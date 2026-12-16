import { DbUserContext, type Tx } from "@usenullish/nullish-db";
import { DateStringCodec, isNullish, type Result, tryCatch } from "@usenullish/nullish-common";
import { PayPayslipService } from "@usenullish/nullish-engine/payroll";
import type { PostgresDbInstance } from "@usenullish/nullish-schema/db";
import type { Jobs } from "@usenullish/nullish-schema/jobs";
import type { Services } from "@usenullish/nullish-schema/services";
import * as z from "zod";
import { refreshAccountBalances } from "../migrations/_helpers/reports";

type Payload = Jobs["PayPayslips"]["Payload"];
type PaymentArgs = Services["Payroll"]["PayPayslip"]["Args"];

export class PayPayslipsWorker extends DbUserContext {
  readonly #db: PostgresDbInstance;
  readonly #payload: Payload;

  private constructor({ db, payload }: { db: PostgresDbInstance; payload: Payload }) {
    super({ db, userId: payload.userId });

    this.#db = db;
    this.#payload = payload;
  }

  static create(args: { db: PostgresDbInstance; payload: Payload }): PayPayslipsWorker {
    return new this(args);
  }

  pay(): Promise<Result<void>> {
    return tryCatch(async () => {
      const { payslipIds, currency, exchangeRate, validOn, bankRelationId } = this.#payload;

      const args: PaymentArgs = {
        currency,
        exchangeRate,
        validOn: isNullish(validOn) ? null : z.decode(DateStringCodec, validOn),
        bankRelationId,
      };

      // 1. Pay the selected payslips using the engine service within a single transaction
      await this._withAuth(async (tx) => {
        for (const payslipId of payslipIds) {
          await this.#payPayslip({ tx, payslipId, args });
        }
      });

      // 2. Refresh the balances, the payments create journal entries
      await refreshAccountBalances({ db: this.#db });
    });
  }

  async #payPayslip({
    tx,
    payslipId,
    args,
  }: {
    tx: Tx;
    payslipId: Payload["payslipIds"][number];
    args: PaymentArgs;
  }): Promise<void> {
    await PayPayslipService.create({
      db: this.#db,
      userId: this.#payload.userId,
      payslipId,
    }).__payInTx__({ tx, args });
  }
}
