import type { DbUserContextArgs, Tx } from "@usenullish/nullish-db";
import { type Result, tryCatch } from "@usenullish/nullish-common";
import { BatchStatus } from "@usenullish/nullish-schema/db";
import {
  type Jobs as JobsType,
  type TriggerJobs,
  TriggeredJobKey,
} from "@usenullish/nullish-schema/jobs";
import type { Records } from "@usenullish/nullish-schema/records";
import type { Services } from "@usenullish/nullish-schema/services";
import { EngineError } from "../../errors";
import { ServiceContext } from "../../_service/service";
import { getAccountingSetting } from "../../core/_helpers/accounting-settings";
import { getBatch, listBatchExchangeRates, listWageCurrencies } from "../_helpers/batches";

type Batch = Records["Payroll"]["Batches"]["Select"];
type Wage = Records["Payroll"]["Wages"]["Select"];
type UserId = Records["Auth"]["Users"]["Select"]["id"];
type ExchangeRates = JobsType["DraftPayslips"]["Payload"]["exchangeRates"];
type DraftPayslipsResult = Services["Payroll"]["DraftPayslips"]["Result"];

export type JobsBatchServiceArgs = DbUserContextArgs & {
  batchId: Batch["id"];
  jobs: TriggerJobs;
};

class BatchClosedError extends EngineError {}

// TODO: refactor to rename and create a _batch.jobs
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

  draft({ exchangeRates }: { exchangeRates: ExchangeRates }): Promise<Result<DraftPayslipsResult>> {
    return tryCatch(async () => {
      return await this._withAuth(async (tx): Promise<DraftPayslipsResult> => {
        // 1. Ensure the user has access to the batch and that it takes payslips
        const batch = await getBatch({ tx, id: this.#batchId });

        this.#assertOpen({ batch });

        // 2. Queue the job with the given rates
        return await this.#queue({ tx, batch, exchangeRates });
      });
    });
  }

  addMissing({
    exchangeRates,
  }: {
    exchangeRates: ExchangeRates;
  }): Promise<Result<DraftPayslipsResult>> {
    return tryCatch(async () => {
      return await this._withAuth(async (tx): Promise<DraftPayslipsResult> => {
        // 1. Ensure the user has access to the batch and that it takes payslips
        const batch = await getBatch({ tx, id: this.#batchId });

        this.#assertOpen({ batch });

        // 2. Reuse the rates of the payslips already in the batch, so that a currency keeps one rate
        // within the month, e.g. EUR at 0.93 for every payslip in EUR. The given rates only cover
        // the currencies new to the batch.
        const batchRates = await listBatchExchangeRates({ tx, batchId: batch.id });

        const newRates = exchangeRates.filter(
          ({ currency }) => !batchRates.some((rate) => rate.currency === currency),
        );

        // 3. Queue the job with the rates of the batch and the new ones
        return await this.#queue({ tx, batch, exchangeRates: [...batchRates, ...newRates] });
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

  async #queue({
    tx,
    batch,
    exchangeRates,
  }: {
    tx: Tx;
    batch: Batch;
    exchangeRates: ExchangeRates;
  }): Promise<DraftPayslipsResult> {
    // Reject without a rate for each currency of the month's wages other than the base currency,
    // e.g. EUR for a March batch with wages in EUR, and return the missing ones
    const missing = await this.#listMissingExchangeRates({ tx, batch, exchangeRates });

    // Unlike e.g. the "open" assertion of the callers we send back a specific rejection to the client
    // for the missing exchange rates. That way, it can read the information and
    // present the user a form to resolve the problems or a LLM could try to resolve it itself.
    if (missing.length > 0) {
      return { status: "rejected", exchangeRates: missing };
    }

    const job = await this.#jobs.trigger({
      key: TriggeredJobKey.DraftPayslips,
      payload: {
        batchId: batch.id,
        userId: this.#userId,
        exchangeRates,
      },
    });

    return { status: "queued", ...job };
  }

  #assertOpen({ batch: { id, status } }: { batch: Batch }) {
    if (status === BatchStatus.CLOSED) {
      throw new BatchClosedError(`Batch ${id} is closed and takes no new payslip`);
    }
  }

  async #listMissingExchangeRates({
    tx,
    batch,
    exchangeRates,
  }: {
    tx: Tx;
    batch: Batch;
    exchangeRates: ExchangeRates;
  }): Promise<Wage["currency"][]> {
    const [currencies, { baseCurrency }] = await Promise.all([
      listWageCurrencies({ tx, organizationId: batch.organizationId, batch }),
      getAccountingSetting({ tx, organizationId: batch.organizationId }),
    ]);

    return currencies.filter(
      (currency) =>
        currency !== baseCurrency && !exchangeRates.some((rate) => rate.currency === currency),
    );
  }
}
