import type { Tx } from "@usenullish/nullish-db";
import { type Result, tryCatch } from "@usenullish/nullish-common";
import { type Jobs as JobsType, TriggeredJobKey } from "@usenullish/nullish-schema/jobs";
import type { Records } from "@usenullish/nullish-schema/records";
import type { Services } from "@usenullish/nullish-schema/services";
import { JobsBatchService, type JobsBatchServiceArgs } from "./_batch.jobs";
import { getAccountingSetting } from "../../core/_helpers/accounting-settings";
import {
  listBatchExchangeRates,
  listStatutoryRateCurrencies,
  listWageCurrencies,
} from "../_helpers/batches";

type Batch = Records["Payroll"]["Batches"]["Select"];
type Wage = Records["Payroll"]["Wages"]["Select"];
type ExchangeRates = JobsType["DraftPayslips"]["Payload"]["exchangeRates"];
type DraftPayslipsResult = Services["Payroll"]["DraftPayslips"]["Result"];

export class JobsBatchDraftService extends JobsBatchService {
  private constructor(args: JobsBatchServiceArgs) {
    super(args);
  }

  static create(args: JobsBatchServiceArgs): JobsBatchDraftService {
    return new this(args);
  }

  draft({ exchangeRates }: { exchangeRates: ExchangeRates }): Promise<Result<DraftPayslipsResult>> {
    return tryCatch(async () => {
      return await this._withAuth(async (tx): Promise<DraftPayslipsResult> => {
        // 1. Ensure the user has access to the batch and that it takes payslips
        const batch = await this._loadDraftBatch({ tx });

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
        const batch = await this._loadDraftBatch({ tx });

        // 2. Reuse the rates already saved on the batch, so that a currency keeps one rate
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
    return this._jobState({ key: TriggeredJobKey.DraftPayslips, jobId });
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
    // Reject without a rate for each currency of the month's wages and of the statutory rates other
    // than the base currency, e.g. EUR for a March batch with wages in EUR, or CHF for an
    // organization in EUR, and return the missing ones
    const missing = await this.#listMissingExchangeRates({ tx, batch, exchangeRates });

    // Unlike e.g. the "open" assertion of the callers we send back a specific rejection to the client
    // for the missing exchange rates. That way, it can read the information and
    // present the user a form to resolve the problems or a LLM could try to resolve it itself.
    if (missing.length > 0) {
      return { status: "rejected", exchangeRates: missing };
    }

    const job = await this._trigger<JobsType["DraftPayslips"]["Payload"]>({
      key: TriggeredJobKey.DraftPayslips,
      batch,
      payload: { exchangeRates },
    });

    return { status: "queued", ...job };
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
    const [wageCurrencies, statutoryCurrencies, { baseCurrency }] = await Promise.all([
      listWageCurrencies({ tx, organizationId: batch.organizationId, batch }),
      listStatutoryRateCurrencies({ tx, batch }),
      getAccountingSetting({ tx, organizationId: batch.organizationId }),
    ]);

    const currencies = new Set([...wageCurrencies, ...statutoryCurrencies]);

    return [...currencies].filter(
      (currency) =>
        currency !== baseCurrency && !exchangeRates.some((rate) => rate.currency === currency),
    );
  }
}
