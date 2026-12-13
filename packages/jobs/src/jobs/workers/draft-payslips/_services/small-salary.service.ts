import type { Tx } from "@usenullish/nullish-db";
import { StatutoryContribution } from "@usenullish/nullish-schema/db";
import type { Records } from "@usenullish/nullish-schema/records";
import type { PayslipStatutoryContribution } from "../_helpers/drafts";
import { type IssuedEmployeePayslip, listIssuedEmployeePayslips } from "../_helpers/small-salary";

type Amount = Records["Payroll"]["PayslipLines"]["Select"]["amount"];
type SmallSalaryAnnualLimit = NonNullable<
  Records["Payroll"]["StatutoryContributionRates"]["Select"]["smallSalaryAnnualLimit"]
>;

type SmallSalaryResult = { type: "owed"; base: Amount } | { type: "exempted" };

type ComputeBaseArgs = {
  contribution: PayslipStatutoryContribution["rate"]["contribution"];
  base: Amount;
  smallSalaryAnnualLimit: SmallSalaryAnnualLimit;
  issuedPayslips: IssuedEmployeePayslip[];
};

// Up to a yearly limit per employer (e.g. CHF 2,500), a salary pays no AHV/IV/EO and no ALV. Above it,
// both are owed on the whole salary, not only on the part above (AHV/IV Merkblatt 2.04, Ziffer 1).
//
// Whether the year ends above the limit is only known at its end, so the payslips charge nothing
// while the salary of the year so far, all the employments in the organization together, stays at or
// under the limit. The payslip that goes above it catches up the earlier months:
// - the AHV/IV/EO base is the salary of the year so far minus what earlier payslips already charged;
// - the ALV keeps its base, since the yearly maximum salary already catches up the earlier months.
//
// Note: a payslip bringing the year back under the limit, e.g. with a correction, gives nothing back.
// It has to be adjusted by hand.
// AHV/IV Merkblatt 2.04 Beiträge auf geringfügigen Löhnen and Swissdec ELM 6.0.1, Kap. 8.1.4
// AHV-/ALV-freie Personen
export class SmallSalaryService {
  private constructor() {}

  static create(): SmallSalaryService {
    return new this();
  }

  async computeBaseOverLimit({
    tx,
    payslip,
    contribution,
    base,
    smallSalaryAnnualLimit,
  }: {
    tx: Tx;
    payslip: PayslipStatutoryContribution["payslip"];
    contribution: PayslipStatutoryContribution["rate"]["contribution"];
    base: Amount;
    smallSalaryAnnualLimit: SmallSalaryAnnualLimit;
  }): Promise<SmallSalaryResult> {
    const issuedPayslips = await listIssuedEmployeePayslips({ tx, payslip });

    return this.#computeBase({ contribution, base, smallSalaryAnnualLimit, issuedPayslips });
  }

  __computeBaseForTest__(args: ComputeBaseArgs): SmallSalaryResult {
    return this.#computeBase(args);
  }

  #computeBase({
    contribution,
    base,
    smallSalaryAnnualLimit,
    issuedPayslips,
  }: ComputeBaseArgs): SmallSalaryResult {
    const cumulatedBase = issuedPayslips.reduce((sum, issued) => sum + issued.base, base);

    if (cumulatedBase <= smallSalaryAnnualLimit) {
      return { type: "exempted" };
    }

    // TODO: this should not find place here we are mixing concerns
    if (contribution !== StatutoryContribution.SOCIAL_SECURITY) {
      return { type: "owed", base };
    }

    const issuedSocialSecurityBase = issuedPayslips.reduce(
      (sum, issued) => sum + issued.socialSecurityBase,
      0n,
    );

    return { type: "owed", base: cumulatedBase - issuedSocialSecurityBase };
  }
}
