import { isArrayAtLeastOne } from "@usenullish/nullish-common";
import type { Tx } from "@usenullish/nullish-db";
import {
  listOrganizationContributions,
  type PayslipIds,
  type PayslipOrganizationContribution,
} from "../_helpers/drafts";
import {
  type IssuedOrganizationContribution,
  listIssuedOrganizationContributions,
} from "../_helpers/issued-organization-contributions";
import { computeBaseWithinSalaryRange, splitContributions } from "../_helpers/salary-range";

export class OrganizationContributionsService {
  private constructor() {}

  static create(): OrganizationContributionsService {
    return new this();
  }

  async compute({
    tx,
    payslipIds,
  }: {
    tx: Tx;
    payslipIds: PayslipIds;
  }): Promise<PayslipOrganizationContribution[]> {
    // 1. List all the organization contributions that should potentially be drafted
    // for all the payslips of the batch.
    const contributions = await listOrganizationContributions({
      tx,
      payslipIds,
    });

    // 2. Split the contributions with and without min/max salary rules
    const [standard, withSalaryRange] = splitContributions({ contributions });

    if (!isArrayAtLeastOne(withSalaryRange)) {
      return standard;
    }

    // 3. List, for all the payslips, the org contributions of the payslips already issued earlier in the year
    // for the same employment, with the salary and the base they were charged on
    const issuedContributions = await listIssuedOrganizationContributions({
      tx,
      payslipIds,
    });

    // 4. Return the contributions without rules and those with rules, their base computed
    return [
      ...standard,
      ...withSalaryRange.map((contribution) =>
        this.#computeBase({ contribution, issuedContributions }),
      ),
    ];
  }

  #computeBase({
    contribution,
    issuedContributions,
  }: {
    contribution: PayslipOrganizationContribution;
    issuedContributions: IssuedOrganizationContribution[];
  }): PayslipOrganizationContribution {
    const { payslip, rate, base } = contribution;

    const issued = issuedContributions.find(
      ({ payslipId, contribution, code }) =>
        payslipId === payslip.id && contribution === rate.contribution && code === rate.code,
    );

    return {
      ...contribution,
      ...computeBaseWithinSalaryRange({
        salary: base,
        rate,
        payslip,
        // no match means the employment had no issued payslip for this contract earlier in the year
        issuedBases: issued?.bases ?? { lines: 0n, contribution: 0n },
      }),
    };
  }
}
