import { type Result, tryCatch } from "@usenullish/nullish-common";
import { ApiPayslips } from "~/lib/api/payslips.api";
import type { ApiWithPayslipIdArgs } from "~/lib/api/_payslips";
import { Service } from "./_services";

export class PayslipsService extends Service {
  private constructor() {
    super();
  }

  static create(): PayslipsService {
    return new this();
  }

  delete = async ({ payslipId }: ApiWithPayslipIdArgs): Promise<Result<void>> => {
    return await tryCatch(async () => {
      await ApiPayslips.create().delete({ payslipId });
    });
  };
}
