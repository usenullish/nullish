import { type Result, tryCatch } from "@usenullish/nullish-common";
import type { Tx } from "@usenullish/nullish-db";
import { BankMovementStatus } from "@usenullish/nullish-schema/db";
import type { Records } from "@usenullish/nullish-schema/records";
import { PayslipWithPaymentService, type PayslipServiceArgs } from "./_payslip.with-payment";
import { getPayslip, getPayslipAggregates } from "../_helpers/payslips";
import { insertMovementJournalEntry } from "../../banking/_helpers/movement-journal";
import { getMovement, updateMovement } from "../../banking/_helpers/movements";
import { getAccountingSetting } from "../../core/_helpers/accounting-settings";
import { EngineError } from "../../errors";

type SelectMovement = Records["Banking"]["Movements"]["Select"];

class MovementAlreadyReconciledError extends EngineError {}
class MovementNotOutgoingError extends EngineError {}
class MovementForeignCurrencyError extends EngineError {}
class MovementAmountMismatchError extends EngineError {}

export class ReconcilePayslipService extends PayslipWithPaymentService {
  readonly #payslipId: PayslipServiceArgs["payslipId"];

  private constructor(args: PayslipServiceArgs) {
    super(args);

    this.#payslipId = args.payslipId;
  }

  static create(args: PayslipServiceArgs): ReconcilePayslipService {
    return new this(args);
  }

  reconcile({ movementId }: { movementId: SelectMovement["id"] }): Promise<Result<SelectMovement>> {
    return this._withViewRefresh(async () => {
      return await this.#reconcile({ movementId });
    });
  }

  #reconcile({
    movementId,
  }: {
    movementId: SelectMovement["id"];
  }): Promise<Result<SelectMovement>> {
    return tryCatch(async () => {
      return await this._withAuth(async (tx) => {
        // 1. Load the movement
        const movement = await getMovement({
          tx,
          id: movementId,
          lock: "no key update",
        });

        // 2. Assert it's not yet reconciled, value is < 0 in expected currency and matches the amount to pay
        await this.#assertMovement({ tx, movement });

        // 3. Use the payslip pay service to apply the payment with the accounting rules
        const { journalEntryId } = await this._pay({
          tx,
          bankRelationId: movement.bankRelationId,
          validOn: movement.bookedOn,
        });

        // 4. Record a link between the movement and the journal entry
        await insertMovementJournalEntry({
          tx,
          organizationId: movement.organizationId,
          movementId: movement.id,
          journalEntryId,
        });

        // 5. Update the status of the movement to reconciled
        return await this.#updateMovementStatusToReconciled({
          tx,
          movementId: movement.id,
        });
      });
    });
  }

  async #assertMovement({ tx, movement }: { tx: Tx; movement: SelectMovement }): Promise<void> {
    if (movement.status !== BankMovementStatus.UNRECONCILED) {
      throw new MovementAlreadyReconciledError(
        `Bank movement ${movement.id} is ${movement.status} and cannot be reconciled`,
      );
    }

    if (movement.amount >= 0n) {
      throw new MovementNotOutgoingError(
        `Bank movement ${movement.id} is not an outgoing payment and cannot pay a payslip`,
      );
    }

    const [{ baseCurrency }, payslip, { toPayAmount }] = await Promise.all([
      getAccountingSetting({ tx, organizationId: movement.organizationId }),
      getPayslip({ tx, id: this.#payslipId }),
      getPayslipAggregates({ tx, payslipId: this.#payslipId }),
    ]);

    if (movement.currency !== baseCurrency) {
      throw new MovementForeignCurrencyError(
        `Bank movement ${movement.id} is in ${movement.currency}, only movements in ${baseCurrency} can be reconciled with a payslip for now`,
      );
    }

    if (movement.currency !== payslip.currency || -movement.amount !== toPayAmount) {
      throw new MovementAmountMismatchError(
        `Bank movement ${movement.id} does not match the amount to pay of payslip ${payslip.id}`,
      );
    }
  }

  async #updateMovementStatusToReconciled({
    tx,
    movementId,
  }: {
    tx: Tx;
    movementId: SelectMovement["id"];
  }): Promise<SelectMovement> {
    return await updateMovement({
      tx,
      movementId,
      values: { status: BankMovementStatus.RECONCILED },
    });
  }
}
