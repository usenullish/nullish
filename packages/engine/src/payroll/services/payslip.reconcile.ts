import { assertNonNullish, type Result, tryCatch } from "@usenullish/nullish-common";
import type { Tx } from "@usenullish/nullish-db";
import { BankMovementStatus, EXCHANGE_RATE_ONE } from "@usenullish/nullish-schema/db";
import { type Records } from "@usenullish/nullish-schema/records";
import { type PayslipServiceArgs, PayslipWithPaymentService } from "./_payslip.with-payment";
import { getPayslipAggregates } from "../_helpers/payslips";
import { insertMovementJournalEntry } from "../../banking/_helpers/movement-journal";
import { getMovement, updateMovement } from "../../banking/_helpers/movements";
import { getAccountingSetting } from "../../core/_helpers/accounting-settings";
import { EngineError } from "../../errors";

type SelectMovement = Records["Banking"]["Movements"]["Select"];

type JournalEntrySelect = Records["Ledger"]["JournalEntries"]["Select"];

class MovementAlreadyReconciledError extends EngineError {}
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
      return await this._withAuthAndStream(async (tx) => {
        // 1. Load the movement
        const movement = await getMovement({
          tx,
          id: movementId,
          lock: "no key update",
        });

        // 2. Assert it's not yet reconciled, in expected currency and its value is the amount to pay
        await this.#assertMovement({ tx, movement });

        // 3. Use the payslip pay service to apply the payment with the accounting rules
        const { journalEntryId } = await this._pay({
          tx,
          bankRelationId: movement.bankRelationId,
          currency: movement.currency,
          exchangeRate: EXCHANGE_RATE_ONE,
          validOn: movement.bookedOn,
        });

        // We cannot really test this because a movement of 0 can't really exist
        // So we should actually never hit that guard
        assertNonNullish(
          journalEntryId,
          `Payslip ${this.#payslipId} has nothing to pay and cannot be reconciled`,
        );

        // 4. Record a link between the movement and the journal entries
        await this.#recordMovement({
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

    const [{ baseCurrency }, { toPayAmount }] = await Promise.all([
      getAccountingSetting({
        tx,
        organizationId: movement.organizationId,
      }),
      getPayslipAggregates({ tx, payslipId: this.#payslipId }),
    ]);

    if (movement.currency !== baseCurrency) {
      throw new MovementForeignCurrencyError(
        `Bank movement ${movement.id} is in ${movement.currency}, only movements in ${baseCurrency} can be reconciled with a payslip for now`,
      );
    }

    // A payslip is paid in full: the salary goes out of the bank, a negative amount to pay comes in
    if (-movement.amount !== toPayAmount) {
      throw new MovementAmountMismatchError(
        `Bank movement ${movement.id} does not match the amount to pay of payslip ${this.#payslipId}`,
      );
    }
  }

  async #recordMovement({
    tx,
    organizationId,
    movementId,
    journalEntryId,
  }: {
    tx: Tx;
    organizationId: SelectMovement["organizationId"];
    movementId: SelectMovement["id"];
    journalEntryId: JournalEntrySelect["id"];
  }) {
    await insertMovementJournalEntry({
      tx,
      organizationId,
      movementId,
      journalEntryId,
    });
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
