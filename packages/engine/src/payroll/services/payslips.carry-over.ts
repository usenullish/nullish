import type { DbUserContextArgs, Tx } from "@usenullish/nullish-db";
import { assertArrayAtLeastOne, type Result, tryCatch } from "@usenullish/nullish-common";
import { BatchStatus, PayslipStatus } from "@usenullish/nullish-schema/db";
import type { Records } from "@usenullish/nullish-schema/records";
import { type Services, ServicesSchema } from "@usenullish/nullish-schema/services";
import { ServiceContext } from "../../_service/service";
import { EngineError } from "../../errors";
import { getBatch, hasDraftPayslips, issueBatch } from "../_helpers/batches";
import { updatePayslipsStatus } from "../_helpers/payslips";

type Batch = Records["Payroll"]["Batches"]["Select"];
type Payslip = Records["Payroll"]["Payslips"]["Select"];
type CarryOverPayslipsArgs = Services["Payroll"]["CarryOverPayslips"]["Args"];

export type CarryOverPayslipsServiceArgs = DbUserContextArgs & {
  batchId: Batch["id"];
};

class CarryOverBatchNotDraftError extends EngineError {}
class CarryOverPayslipsNotDraftError extends EngineError {}

/**
 * Issues or pays draft payslips without any journal entry. For the months paid with another software
 * before the organization switched, whose salaries are already in the accounting it took over.
 *
 * Used for migration purposes if a new company move over during the year.
 */
export class CarryOverPayslipsService extends ServiceContext {
  readonly #batchId: Batch["id"];

  private constructor({ batchId, ...rest }: CarryOverPayslipsServiceArgs) {
    super(rest);

    this.#batchId = batchId;
  }

  static create(args: CarryOverPayslipsServiceArgs): CarryOverPayslipsService {
    return new this(args);
  }

  carryOver(args: CarryOverPayslipsArgs): Promise<Result<Batch>> {
    return tryCatch(async () => {
      const { payslipIds, status } =
        ServicesSchema.PayrollSchema.CarryOverPayslipsArgsSchema.parse(args);

      assertArrayAtLeastOne(payslipIds);

      return await this._withAuth(
        async (tx) => await this.#carryOver({ tx, ids: payslipIds, status }),
      );
    });
  }

  async #carryOver({
    tx,
    ids,
    status,
  }: {
    tx: Tx;
    ids: [Payslip["id"], ...Payslip["id"][]];
    status: CarryOverPayslipsArgs["status"];
  }): Promise<Batch> {
    // 1. Get the batch with a lock as we may update its status
    const batch = await getBatch({ tx, id: this.#batchId, lock: "no key update" });

    // 2. Assert the batch is open
    if (batch.status !== BatchStatus.DRAFT) {
      throw new CarryOverBatchNotDraftError(`Batch ${batch.id} is ${batch.status}`);
    }

    // 3. Issue the payslips. Always, because the status can only go from draft to issued to paid.
    const issuedPayslips = await updatePayslipsStatus({
      tx,
      batchId: batch.id,
      ids,
      from: PayslipStatus.DRAFT,
      to: PayslipStatus.ISSUED,
    });

    if (issuedPayslips.length !== ids.length) {
      throw new CarryOverPayslipsNotDraftError(
        `Some payslips are not draft payslips of batch ${batch.id}`,
      );
    }

    // 4. Issue the batch once it has no draft left
    const hasDrafts = await hasDraftPayslips({ tx, batchId: batch.id });

    if (!hasDrafts) {
      await issueBatch({ tx, id: batch.id });
    }

    // 5. Pay the payslips. The database pays an issued batch with its last payslip.
    if (status === PayslipStatus.PAID) {
      await updatePayslipsStatus({
        tx,
        batchId: batch.id,
        ids,
        from: PayslipStatus.ISSUED,
        to: PayslipStatus.PAID,
      });
    }

    return await getBatch({ tx, id: batch.id });
  }
}
