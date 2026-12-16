import { type Result, tryCatch } from "@usenullish/nullish-common";
import type { Tx } from "@usenullish/nullish-db";
import type { Records } from "@usenullish/nullish-schema/records";
import type { Services } from "@usenullish/nullish-schema/services";
import { PayslipWithPaymentService, type PayslipServiceArgs } from "./_payslip.with-payment";

type Payslip = Records["Payroll"]["Payslips"]["Select"];

export class PayPayslipService extends PayslipWithPaymentService {
  private constructor(args: PayslipServiceArgs) {
    super(args);
  }

  static create(args: PayslipServiceArgs): PayPayslipService {
    return new this(args);
  }

  pay(args: Services["Payroll"]["PayPayslip"]["Args"]): Promise<Result<Payslip>> {
    const pay = async () => {
      return tryCatch(async () => {
        return await this._withAuth(async (tx) => {
          return await this.#pay({ args, tx });
        });
      });
    };

    return this._withViewRefresh(async () => {
      return await pay();
    });
  }

  // TODO: similar as __createInTx__ in journal, not convinced by this pattern of exposing
  //  a service to the jobs
  async __payInTx__(payload: {
    args: Services["Payroll"]["PayPayslip"]["Args"];
    tx: Tx;
  }): Promise<Payslip> {
    return await this.#pay(payload);
  }

  async #pay({
    args,
    tx,
  }: {
    args: Services["Payroll"]["PayPayslip"]["Args"];
    tx: Tx;
  }): Promise<Payslip> {
    const { payslip } = await this._pay({ ...args, tx });
    return payslip;
  }
}
