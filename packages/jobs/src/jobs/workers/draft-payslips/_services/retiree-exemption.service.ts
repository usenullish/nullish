import type { Tx } from "@usenullish/nullish-db";
import { firstDayOfYear, isNullish, monthIndex } from "@usenullish/nullish-common";
import type { Records } from "@usenullish/nullish-schema/records";
import type { Views } from "@usenullish/nullish-schema/views";
import { type IssuedEmployeePayslip, listIssuedPayslips } from "../_helpers/issued-payslips";
import { getRetireePayslip, listEmployeeEmployments } from "../_helpers/retiree-exemption";

type Payslip = Pick<Records["Payroll"]["Payslips"]["Select"], "startOn" | "endOn">;
type Employment = Pick<Records["Payroll"]["Employments"]["Select"], "startOn" | "endOn">;
type Amount = Records["Payroll"]["PayslipLines"]["Select"]["amount"];
type AnnualExemption = NonNullable<
  Records["Payroll"]["StatutoryContributionRates"]["Select"]["retireeAnnualExemption"]
>;
type RetiresOn = NonNullable<Views["Payroll"]["EmployeeAges"]["Select"]["retiresOn"]>;

type ComputeBaseArgs = {
  salary: Amount;
  annualExemption: AnnualExemption;
  retiresOn: RetiresOn;
  payslip: Payslip;
  issuedPayslips: IssuedEmployeePayslip[];
  employments: Employment[];
};

// The AHV/IV/EO base of a payslip of a working retiree, from the month after they retire. The salaries
// and the exemption are cumulated over the year since the exemption started:
// 1. cumulated salary: the salary of this payslip and of the earlier issued ones;
// 2. cumulated exemption: 1/12 of the yearly exemption for each month employed, the months of entry
//    and exit and the months without salary included;
// 3. cumulated base: the cumulated salary minus the cumulated exemption, never below 0;
// 4. base of the payslip: the cumulated base minus the bases of the earlier issued payslips. It can
//    be negative, giving back what an earlier month charged.
// Swissdec ELM 6.0.1, Kap. 8.1.5 AHV-Rentenbezüger, Berechnung and Beispiele 1 to 3
//
// Note: a month without salary gets no AHV/IV/EO contribution, so what it would give back (Beispiel 2,
// July) comes with the next paid month. If no paid month follows in the year, the payslip has to be
// adjusted by hand.
export class RetireeExemptionService {
  private constructor() {}

  static create(): RetireeExemptionService {
    return new this();
  }

  async computeBaseAfterExemption({
    tx,
    payslipId,
    salary,
    annualExemption,
  }: {
    tx: Tx;
    payslipId: Records["Payroll"]["Payslips"]["Select"]["id"];
    salary: Amount;
    annualExemption: AnnualExemption;
  }): Promise<{ base: Amount }> {
    const payslip = await getRetireePayslip({ tx, payslipId });

    const issuedPayslips = await listIssuedPayslips({ tx, payslip });
    const employments = await listEmployeeEmployments({ tx, employeeId: payslip.employeeId });

    return this.#computeBase({
      salary,
      annualExemption,
      retiresOn: payslip.retiresOn,
      payslip,
      issuedPayslips,
      employments,
    });
  }

  __computeBaseForTestOnly__(args: ComputeBaseArgs): { base: Amount } {
    return this.#computeBase(args);
  }

  #computeBase({
    salary,
    annualExemption,
    retiresOn,
    payslip,
    issuedPayslips,
    employments,
  }: ComputeBaseArgs): { base: Amount } {
    const months = this.#countMonthsEmployed({ retiresOn, payslip, employments });

    const retireePayslips = issuedPayslips.filter(({ hasRetireeExemption }) => hasRetireeExemption);

    const cumulatedSalary = retireePayslips.reduce(
      (sum, issued) => sum + issued.bases.lines,
      salary,
    );
    const cumulatedExemption = (annualExemption * BigInt(months)) / 12n;
    const cumulatedBase =
      cumulatedSalary > cumulatedExemption ? cumulatedSalary - cumulatedExemption : 0n;

    const issuedBase = retireePayslips.reduce(
      (sum, issued) => sum + issued.bases.socialSecurity,
      0n,
    );

    return { base: cumulatedBase - issuedBase };
  }

  // The months from the start of the exemption to the month of the payslip in which the employee is
  // employed, i.e. from January or, the year they retire, from the month after it.
  #countMonthsEmployed({
    retiresOn,
    payslip,
    employments,
  }: {
    retiresOn: RetiresOn;
    payslip: Payslip;
    employments: Employment[];
  }): number {
    const lastMonth = monthIndex(payslip.endOn);
    const firstMonth = Math.max(
      monthIndex(firstDayOfYear(payslip.startOn)),
      monthIndex(retiresOn) + 1,
    );

    const employed = (month: number): boolean =>
      employments.some(
        ({ startOn, endOn }) =>
          monthIndex(startOn) <= month && (isNullish(endOn) || month <= monthIndex(endOn)),
      );

    return Array.from({ length: lastMonth - firstMonth + 1 }, (_, i) => firstMonth + i).filter(
      employed,
    ).length;
  }
}
