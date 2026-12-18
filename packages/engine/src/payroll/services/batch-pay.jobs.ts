import {
  isArrayAtLeastOne,
  isNullish,
  type Result,
  toLocalDateString,
  tryCatch,
} from "@usenullish/nullish-common";
import type { Tx } from "@usenullish/nullish-db";
import { listPayslipsByIds } from "@usenullish/nullish-queries";
import { PayslipStatus } from "@usenullish/nullish-schema/db";
import { type Jobs as JobsType, TriggeredJobKey } from "@usenullish/nullish-schema/jobs";
import type { Records } from "@usenullish/nullish-schema/records";
import { type Services, ServicesSchema } from "@usenullish/nullish-schema/services";
import { EngineError } from "../../errors";
import { JobsBatchService, type JobsBatchServiceArgs } from "./_batch.jobs";

type Batch = Records["Payroll"]["Batches"]["Select"];
type ScheduledJob = JobsType["Common"]["ScheduledJobs"];
type PayPayslipsArgs = Services["Payroll"]["PayPayslips"]["Args"];

class PayslipsNotInBatchError extends EngineError {}
class PayslipsNotIssuedError extends EngineError {}
class PayslipsCurrencyMismatchError extends EngineError {}

export class JobsBatchPayService extends JobsBatchService {
  private constructor(args: JobsBatchServiceArgs) {
    super(args);
  }

  static create(args: JobsBatchServiceArgs): JobsBatchPayService {
    return new this(args);
  }

  pay(args: PayPayslipsArgs): Promise<Result<ScheduledJob>> {
    return tryCatch(async () => {
      const { payslipIds, currency, exchangeRate, validOn, bankRelationId } =
        ServicesSchema.PayrollSchema.PayPayslipsArgsSchema.parse(args);

      return await this._withAuth(async (tx): Promise<ScheduledJob> => {
        // 1. Ensure the user has access to the batch and that it is issued
        const batch = await this._loadIssuedBatch({ tx });

        // 2. Ensure the payslips are issued payslips of the batch, in the currency of the payment
        await this.#assertPayslips({ tx, batch, payslipIds, currency });

        // 3. Queue the job
        return await this._trigger<JobsType["PayPayslips"]["Payload"]>({
          key: TriggeredJobKey.PayPayslips,
          batch,
          payload: {
            payslipIds,
            currency,
            exchangeRate,
            validOn: isNullish(validOn) ? null : toLocalDateString(validOn),
            bankRelationId: bankRelationId ?? null,
          },
        });
      });
    });
  }

  jobState({
    jobId,
  }: Pick<ScheduledJob, "jobId">): Promise<Result<JobsType["PayPayslips"]["State"]>> {
    return this._jobState({ key: TriggeredJobKey.PayPayslips, jobId });
  }

  async #assertPayslips({
    tx,
    batch,
    payslipIds,
    currency,
  }: {
    tx: Tx;
    batch: Batch;
    payslipIds: PayPayslipsArgs["payslipIds"];
    currency: PayPayslipsArgs["currency"];
  }): Promise<void> {
    if (!isArrayAtLeastOne(payslipIds)) {
      throw new PayslipsNotInBatchError(`No payslip to pay in batch ${batch.id}`);
    }

    const payslips = await listPayslipsByIds({ tx, batchId: batch.id, ids: payslipIds });

    if (payslips.length !== payslipIds.length) {
      throw new PayslipsNotInBatchError(`Some payslips are not in batch ${batch.id}`);
    }

    if (payslips.some(({ status }) => status !== PayslipStatus.ISSUED)) {
      throw new PayslipsNotIssuedError("Only issued payslips can be paid");
    }

    if (payslips.some(({ currency: payslipCurrency }) => payslipCurrency !== currency)) {
      throw new PayslipsCurrencyMismatchError(
        `Payment currency (${currency}) must match the currency of every payslip`,
      );
    }
  }
}
