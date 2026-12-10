import type { DbUserContextArgs, Tx } from "@usenullish/nullish-db";
import { type Result, tryCatch } from "@usenullish/nullish-common";
import { BatchStatus } from "@usenullish/nullish-schema/db";
import {
  type Jobs as JobsType,
  type TriggerJobs,
  TriggeredJobKey,
} from "@usenullish/nullish-schema/jobs";
import type { Records } from "@usenullish/nullish-schema/records";
import { EngineError } from "../../errors";
import { ServiceContext } from "../../_service/service";
import { getAccountingSetting } from "../../core/_helpers/accounting-settings";
import { getBatch, listWageCurrencies } from "../_helpers/batches";

type Batch = Records["Payroll"]["Batches"]["Select"];
type UserId = Records["Auth"]["Users"]["Select"]["id"];
type ExchangeRates = JobsType["DraftPayslips"]["Payload"]["exchangeRates"];

export type JobsBatchServiceArgs = DbUserContextArgs & {
  batchId: Batch["id"];
  jobs: TriggerJobs;
};

class BatchClosedError extends EngineError {}
class BatchExchangeRateMissingError extends EngineError {}

export class JobsBatchService extends ServiceContext {
  readonly #batchId: Batch["id"];
  readonly #jobs: TriggerJobs;
  readonly #userId: UserId;

  private constructor({ batchId, jobs, userId, ...rest }: JobsBatchServiceArgs) {
    super({ userId, ...rest });

    this.#batchId = batchId;
    this.#jobs = jobs;
    this.#userId = userId;
  }

  static create(args: JobsBatchServiceArgs): JobsBatchService {
    return new this(args);
  }

  draft({
    exchangeRates,
  }: {
    exchangeRates: ExchangeRates;
  }): Promise<Result<JobsType["Common"]["ScheduledJobs"]>> {
    return tryCatch(async () => {
      return await this._withAuth(async (tx) => {
        // 1. Ensure the user has access to the batch and that it takes payslips
        const batch = await getBatch({ tx, id: this.#batchId });

        this.#assertOpen({ batch });

        // 2. Ensure a rate is given for each currency of the month's wages other than the base
        // currency, e.g. EUR for a March batch with wages in EUR
        await this.#assertExchangeRates({ tx, batch, exchangeRates });

        // 3. Trigger the job
        return await this.#jobs.trigger({
          key: TriggeredJobKey.DraftPayslips,
          payload: {
            batchId: batch.id,
            userId: this.#userId,
            exchangeRates,
          },
        });
      });
    });
  }

  jobState({
    jobId,
  }: Pick<JobsType["Common"]["ScheduledJobs"], "jobId">): Promise<
    Result<JobsType["DraftPayslips"]["State"]>
  > {
    return tryCatch(async () => {
      return await this._withAuth(async (tx) => {
        // 1. Ensure the user has access to the batch
        const batch = await getBatch({ tx, id: this.#batchId });

        // 2. Ensure the job is the one of the batch
        const { batchId } = await this.#jobs.getPayload<JobsType["DraftPayslips"]["Payload"]>({
          key: TriggeredJobKey.DraftPayslips,
          jobId,
        });

        if (batchId !== batch.id) {
          throw new Error(`Job ${jobId} does not exist`);
        }

        // 3. Retrieve the job state
        return await this.#jobs.getState<JobsType["DraftPayslips"]["State"]>({
          key: TriggeredJobKey.DraftPayslips,
          jobId,
        });
      });
    });
  }

  #assertOpen({ batch: { id, status } }: { batch: Batch }) {
    if (status === BatchStatus.CLOSED) {
      throw new BatchClosedError(`Batch ${id} is closed and takes no new payslip`);
    }
  }

  async #assertExchangeRates({
    tx,
    batch,
    exchangeRates,
  }: {
    tx: Tx;
    batch: Batch;
    exchangeRates: ExchangeRates;
  }): Promise<void> {
    const [currencies, { baseCurrency }] = await Promise.all([
      listWageCurrencies({ tx, organizationId: batch.organizationId, batch }),
      getAccountingSetting({ tx, organizationId: batch.organizationId }),
    ]);

    const missing = currencies.filter(
      (currency) =>
        currency !== baseCurrency && !exchangeRates.some((rate) => rate.currency === currency),
    );

    if (missing.length > 0) {
      throw new BatchExchangeRateMissingError(
        `An exchange rate to ${baseCurrency} is required for ${missing.join(", ")}`,
      );
    }
  }
}
