import {
  IndividualContribution,
  OrganizationContribution,
  PayslipContributionPayer,
  StatutoryContribution,
  SystemAccountPurpose,
} from "@usenullish/nullish-schema/db";
import { type JournalInsertPosting, type SystemAccounts, systemAccountId } from "./journal";
import type {
  sumIndividualContributions,
  sumOrganizationContributions,
  sumStatutoryAdminCosts,
  sumStatutoryContributions,
} from "./payslips";
import { buildPosting } from "./_postings";

type StatutoryContributionSum = Awaited<ReturnType<typeof sumStatutoryContributions>>[number];
type OrganizationContributionSum = Awaited<ReturnType<typeof sumOrganizationContributions>>[number];
type IndividualContributionSum = Awaited<ReturnType<typeof sumIndividualContributions>>[number];
type ContributionSum =
  | StatutoryContributionSum
  | OrganizationContributionSum
  | IndividualContributionSum;
type AdminCostSum = Awaited<ReturnType<typeof sumStatutoryAdminCosts>>[number];

const contributionSystemAccounts = (
  contribution: ContributionSum["contribution"],
): { due: SystemAccountPurpose; expense: SystemAccountPurpose } => {
  switch (contribution) {
    case StatutoryContribution.SOCIAL_SECURITY:
    case StatutoryContribution.UNEMPLOYMENT_INSURANCE:
      return {
        due: SystemAccountPurpose.SOCIAL_SECURITY_DUE,
        expense: SystemAccountPurpose.SOCIAL_SECURITY_EXPENSE,
      };
    case OrganizationContribution.FAMILY_ALLOWANCE:
      return {
        due: SystemAccountPurpose.FAMILY_ALLOWANCE_DUE,
        expense: SystemAccountPurpose.FAMILY_ALLOWANCE_EXPENSE,
      };
    case OrganizationContribution.OCCUPATIONAL_ACCIDENT_INSURANCE:
    case OrganizationContribution.NON_OCCUPATIONAL_ACCIDENT_INSURANCE:
    case OrganizationContribution.SUPPLEMENTARY_ACCIDENT_INSURANCE:
      return {
        due: SystemAccountPurpose.ACCIDENT_INSURANCE_DUE,
        expense: SystemAccountPurpose.ACCIDENT_INSURANCE_EXPENSE,
      };
    case OrganizationContribution.SICKNESS_INSURANCE:
      return {
        due: SystemAccountPurpose.SICKNESS_INSURANCE_DUE,
        expense: SystemAccountPurpose.SICKNESS_INSURANCE_EXPENSE,
      };
    case IndividualContribution.OCCUPATIONAL_PENSION:
      return {
        due: SystemAccountPurpose.OCCUPATIONAL_PENSION_DUE,
        expense: SystemAccountPurpose.OCCUPATIONAL_PENSION_EXPENSE,
      };
  }
};

const contributionPostings = ({
  contribution,
  payer,
  systemAccounts,
  amount,
  ...rest
}: ContributionSum & { systemAccounts: SystemAccounts }): JournalInsertPosting[] => {
  const { due, expense } = contributionSystemAccounts(contribution);

  const duePosting = buildPosting({
    ...rest,
    amount: -amount,
    accountId: systemAccountId({ systemAccounts, purpose: due }),
  });

  if (payer === PayslipContributionPayer.EMPLOYEE) {
    return [duePosting];
  }

  const expensePosting = buildPosting({
    ...rest,
    amount,
    accountId: systemAccountId({ systemAccounts, purpose: expense }),
  });

  return [expensePosting, duePosting];
};

const adminCostPostings = ({
  systemAccounts,
  ...sum
}: AdminCostSum & { systemAccounts: SystemAccounts }): JournalInsertPosting[] =>
  contributionPostings({ ...sum, payer: PayslipContributionPayer.EMPLOYER, systemAccounts });

// The postings on the same account, currency and side are summed.
//
// For example:
// ┌───────────────┬───────────────────────────────────┐
// │     From      │              Posting              │
// ├───────────────┼───────────────────────────────────┤
// │ AHV, employee │ credit 2271: 530                  │
// ├───────────────┼───────────────────────────────────┤
// │ AHV, employer │ debit 5700: 530, credit 2271: 530 │
// ├───────────────┼───────────────────────────────────┤
// │ ALV, employee │ credit 2271: 110                  │
// ├───────────────┼───────────────────────────────────┤
// │ ALV, employer │ debit 5700: 110, credit 2271: 110 │
// └───────────────┴───────────────────────────────────┘
// gets merged into
// ┌─────────┬───────┬────────┐
// │ Account │ Debit │ Credit │
// ├─────────┼───────┼────────┤
// │ 2271    │       │ 1 280  │
// ├─────────┼───────┼────────┤
// │ 5700    │ 640   │        │
// └─────────┴───────┴────────┘
const sumContributionPostings = (postings: JournalInsertPosting[]): JournalInsertPosting[] =>
  [
    ...Map.groupBy(
      postings,
      ({ accountId, currency, exchangeRate, debit }) =>
        `${accountId}:${currency}:${exchangeRate}:${debit > 0n}`,
    ).values(),
  ].map((samePostings) =>
    samePostings.reduce((sum, { debit, credit }) => ({
      ...sum,
      debit: sum.debit + debit,
      credit: sum.credit + credit,
    })),
  );

// The family allowance is kept apart so that what the employees and the employer owe stay two
// credits, e.g. FAK 60.00 of the employees and 60.00 of the employer are two credits of 60.00 on 2272.
// Same as "Kreditor FAK AN" and "Kreditor FAK AG" in my accountant sheet "Beleg Monat".
const splitFamilyAllowances = ({
  organizationContributions,
}: {
  organizationContributions: OrganizationContributionSum[];
}): {
  familyAllowances: OrganizationContributionSum[];
  otherOrganizationContributions: OrganizationContributionSum[];
} =>
  organizationContributions.reduce<{
    familyAllowances: OrganizationContributionSum[];
    otherOrganizationContributions: OrganizationContributionSum[];
  }>(
    ({ familyAllowances, otherOrganizationContributions }, sum) =>
      sum.contribution === OrganizationContribution.FAMILY_ALLOWANCE
        ? { familyAllowances: [...familyAllowances, sum], otherOrganizationContributions }
        : {
            familyAllowances,
            otherOrganizationContributions: [...otherOrganizationContributions, sum],
          },
    { familyAllowances: [], otherOrganizationContributions: [] },
  );

export const buildContributionPostings = ({
  statutoryContributions,
  organizationContributions,
  individualContributions,
  adminCosts,
  systemAccounts,
}: {
  statutoryContributions: StatutoryContributionSum[];
  organizationContributions: OrganizationContributionSum[];
  individualContributions: IndividualContributionSum[];
  adminCosts: AdminCostSum[];
  systemAccounts: SystemAccounts;
}): JournalInsertPosting[] => {
  const { familyAllowances, otherOrganizationContributions } = splitFamilyAllowances({
    organizationContributions,
  });

  return [
    ...sumContributionPostings([
      ...statutoryContributions.flatMap((sum) => contributionPostings({ ...sum, systemAccounts })),
      ...otherOrganizationContributions.flatMap((sum) =>
        contributionPostings({ ...sum, systemAccounts }),
      ),
      ...individualContributions.flatMap((sum) => contributionPostings({ ...sum, systemAccounts })),
      ...adminCosts.flatMap((sum) => adminCostPostings({ ...sum, systemAccounts })),
    ]),
    ...familyAllowances.flatMap((sum) => contributionPostings({ ...sum, systemAccounts })),
  ];
};
