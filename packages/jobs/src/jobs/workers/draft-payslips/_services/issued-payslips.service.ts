import type { Tx } from "@usenullish/nullish-db";
import {
  type AnnualMaxSalaryContribution,
  computeBaseUpToMaxSalary,
  type PayslipEmployment,
  splitAnnualMaxSalaryContributions,
} from "../_helpers/annual-max-salary";
import type { PayslipStatutoryContribution } from "../_helpers/drafts";
import { type IssuedEmployeePayslip, listIssuedPayslips } from "../_helpers/issued-payslips";
import {
  computeBaseOverLimit,
  type SmallSalaryContribution,
  splitSmallSalaryContributions,
} from "../_helpers/small-salary";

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

    const [withoutSmallSalaryLimit, withSmallSalaryLimit] = splitSmallSalaryContributions({
      contributions,
    });

    const overLimit = this.#computeBaseOverLimit({
      contributions: withSmallSalaryLimit,
      issuedPayslips,
    });

    const [withoutMax, withMax] = splitAnnualMaxSalaryContributions({
      contributions: [...withoutSmallSalaryLimit, ...overLimit],
    });

    const capped = this.#computeBaseUpToMaxSalary({
      payslip,
      contributions: withMax,
      issuedPayslips,
    });

    return [...withoutMax, ...capped];
  }

  #computeBaseOverLimit({
    contributions,
    issuedPayslips,
  }: {
    contributions: SmallSalaryContribution[];
    issuedPayslips: IssuedEmployeePayslip[];
  }): PayslipStatutoryContribution[] {
    return contributions.flatMap(({ contribution, smallSalaryAnnualLimit }) => {
      const result = computeBaseOverLimit({
        contribution: contribution.rate.contribution,
        base: contribution.base,
        smallSalaryAnnualLimit,
        issuedPayslips,
      });

      return result.type === "owed" ? [{ ...contribution, base: result.base }] : [];
    });
  }

  #computeBaseUpToMaxSalary({
    payslip,
    contributions,
    issuedPayslips,
  }: {
    payslip: PayslipEmployment;
    contributions: AnnualMaxSalaryContribution[];
    issuedPayslips: IssuedEmployeePayslip[];
  }): PayslipStatutoryContribution[] {
    return contributions.map(({ contribution, annualMaxSalary }) => {
      const { base } = computeBaseUpToMaxSalary({
        salary: contribution.base,
        annualMaxSalary,
        payslip,
        issuedPayslips,
      });

      return { ...contribution, base };
    });
  }
}
