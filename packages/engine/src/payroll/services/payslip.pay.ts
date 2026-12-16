import { type Result, tryCatch } from "@usenullish/nullish-common";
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
    return this._withViewRefresh(async () => {
      return await this.#pay(args);
    });
  }

  #pay(args: Services["Payroll"]["PayPayslip"]["Args"]): Promise<Result<Payslip>> {
    return tryCatch(async () => {
      return await this._withAuth(async (tx) => {
        const { payslip } = await this._pay({ ...args, tx });
        return payslip;
      });
    });
  }
}
