import type { Tx } from "@usenullish/nullish-db";
import type { Records } from "@usenullish/nullish-schema/records";
import {
  type PayslipEmployment,
  getPayslipEmployment,
  type IssuedUnemploymentInsurancePayslip,
  listIssuedUnemploymentInsurancePayslips,
} from "../_helpers/annual-max-salary";
import { countThirtyDays } from "../_helpers/thirty-days";

type Amount = Records["Payroll"]["PayslipLines"]["Select"]["amount"];
type AnnualMaxSalary = NonNullable<
  Records["Payroll"]["StatutoryContributionRates"]["Select"]["annualMaxSalary"]
>;

type ComputeBaseArgs = {
  salary: Amount;
  annualMaxSalary: AnnualMaxSalary;
  payslip: Pick<PayslipEmployment, "startOn" | "endOn" | "employmentStartOn">;
  issuedPayslips: IssuedUnemploymentInsurancePayslip[];
};

// The ALV is only charged on the salary up to a yearly maximum (e.g. CHF 148,200). It is checked over
// the year, not month by month, so a bonus above the maximum in one month can still be charged when
// the other months are lower.
//
// For each payslip, we work out what may be charged so far this year and subtract what earlier
// payslips already charged:
// - what may be charged so far is the salary so far this year, at most the maximum so far;
// - the maximum so far is the yearly maximum ÷ 360 × the days employed this year, counted from
//   1 January or from the start of the employment (Merkblatt 2.08, Ziffer 3);
// - only the payslips of this employment count: the maximum applies to each employment on its own
//   (Merkblatt 2.08, Ziffer 1).
// AHV/IV Merkblatt 2.08 Beiträge an die Arbeitslosenversicherung, Ziffer 1, 3, 5 and 6, and Swissdec
// ELM 6.0.1, Kap. 8.7.3.3 Berechnung der Versicherungsbeiträge
export class AnnualMaxSalaryService {
  private constructor() {}

  static create(): AnnualMaxSalaryService {
    return new this();
  }

  async computeBaseUpToMaxSalary({
    tx,
    payslipId,
    salary,
    annualMaxSalary,
  }: {
    tx: Tx;
    payslipId: Records["Payroll"]["Payslips"]["Select"]["id"];
    salary: Amount;
    annualMaxSalary: AnnualMaxSalary;
  }): Promise<{ base: Amount }> {
    // TODO: try to refactor we might be able to spare reloading the payslip
    const payslip = await getPayslipEmployment({ tx, payslipId });

    const issuedPayslips = await listIssuedUnemploymentInsurancePayslips({ tx, payslip });

    return this.#computeBase({ salary, annualMaxSalary, payslip, issuedPayslips });
  }

  __computeBaseForTestOnly__(args: ComputeBaseArgs): { base: Amount } {
    return this.#computeBase(args);
  }

  #computeBase({ salary, annualMaxSalary, payslip, issuedPayslips }: ComputeBaseArgs): {
    base: Amount;
  } {
    const yearStartOn = new Date(Date.UTC(payslip.startOn.getUTCFullYear(), 0, 1));
    const startOn =
      payslip.employmentStartOn > yearStartOn ? payslip.employmentStartOn : yearStartOn;

    // - Employed since before the year, March payslip: 1 January to 31 March = 90 days.
    // - Hired on 15 March, March payslip: 15 to 31 March = 16 days.
    // - Hired on 15 March, April payslip: 15 March to 30 April = 46 days.
    const days = BigInt(countThirtyDays({ startOn, endOn: payslip.endOn }));

    const cumulatedSalary = issuedPayslips.reduce((sum, issued) => sum + issued.base, salary);

    // ALV max 148,200 × days / 360, so the cap up to now. e.g. 148,200 × 60 days / 360 = 24,700.
    const cumulatedMax = (annualMaxSalary * days * 2n + 360n) / 720n;

    const cumulatedBase = cumulatedSalary < cumulatedMax ? cumulatedSalary : cumulatedMax;

    // What the earlier payslips were actually charged on
    const issuedBase = issuedPayslips.reduce(
      (sum, issued) => sum + issued.unemploymentInsuranceBase,
      0n,
    );

    return { base: cumulatedBase - issuedBase };
  }
}
