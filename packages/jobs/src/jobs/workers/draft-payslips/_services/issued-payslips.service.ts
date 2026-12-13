import type { Tx } from "@usenullish/nullish-db";
import { computeBaseUpToMaxSalary, type PayslipEmployment } from "../_helpers/annual-max-salary";
import type { PayslipStatutoryContribution } from "../_helpers/drafts";
import { listIssuedPayslips, splitContributions } from "../_helpers/issued-payslips";
import { computeBaseOverLimit } from "../_helpers/small-salary";

export class IssuedPayslipsService {
  private constructor() {}

  static create(): IssuedPayslipsService {
    return new this();
  }

  async compute({
    tx,
    payslip,
    contributions,
  }: {
    tx: Tx;
    payslip: PayslipEmployment;
    contributions: PayslipStatutoryContribution[];
  }): Promise<PayslipStatutoryContribution[]> {
    const issuedPayslips = await listIssuedPayslips({ tx, payslip });

    const [standard, withSmallSalaryLimit, withAnnulMaxSalary] = splitContributions({
      contributions,
      issuedPayslips,
    });

    return [
      ...standard,
      ...withSmallSalaryLimit.map((contribution) => ({
        ...contribution,
        base: computeBaseOverLimit({ base: contribution.base, issuedPayslips }),
      })),
      ...withAnnulMaxSalary.map(({ contribution, annualMaxSalary }) => ({
        ...contribution,
        ...computeBaseUpToMaxSalary({
          salary: contribution.base,
          annualMaxSalary,
          payslip,
          issuedPayslips,
        }),
      })),
    ];
  }
}
