import { describe, expect, test } from "bun:test";
import {
  IndividualContribution,
  OrganizationContribution,
  PayslipContributionPayer,
  StatutoryContribution,
  SystemAccountPurpose,
} from "@usenullish/nullish-schema/db";
import { buildContributionPostings } from "../../../../../src/jobs/workers/issue-payslips/_helpers/contribution-postings";

describe("buildContributionPostings", () => {
  const systemAccounts = Object.values(SystemAccountPurpose).map((purpose) => ({
    purpose,
    accountId: purpose,
  }));

  const chf = { currency: "CHF", exchangeRate: 1 };

  const noContributions = {
    statutoryContributions: [],
    organizationContributions: [],
    individualContributions: [],
    adminCosts: [],
    systemAccounts,
  };

  const debit = ({
    accountId,
    amount,
    currency = "CHF",
    exchangeRate = 1,
  }: {
    accountId: SystemAccountPurpose;
    amount: bigint;
    currency?: string;
    exchangeRate?: number;
  }) => ({ accountId, currency, exchangeRate, debit: amount, credit: 0n });

  const credit = ({
    accountId,
    amount,
    currency = "CHF",
    exchangeRate = 1,
  }: {
    accountId: SystemAccountPurpose;
    amount: bigint;
    currency?: string;
    exchangeRate?: number;
  }) => ({ accountId, currency, exchangeRate, debit: 0n, credit: amount });

  describe("accounts", () => {
    test.each([
      [
        StatutoryContribution.SOCIAL_SECURITY,
        SystemAccountPurpose.SOCIAL_SECURITY_DUE,
        SystemAccountPurpose.SOCIAL_SECURITY_EXPENSE,
      ],
      [
        StatutoryContribution.UNEMPLOYMENT_INSURANCE,
        SystemAccountPurpose.SOCIAL_SECURITY_DUE,
        SystemAccountPurpose.SOCIAL_SECURITY_EXPENSE,
      ],
    ])("books the statutory %s on %s and %s", (contribution, due, expense) => {
      const postings = buildContributionPostings({
        ...noContributions,
        statutoryContributions: [
          { ...chf, contribution, payer: PayslipContributionPayer.EMPLOYER, amount: 10_000n },
        ],
      });

      expect(postings).toEqual([
        debit({ accountId: expense, amount: 10_000n }),
        credit({ accountId: due, amount: 10_000n }),
      ]);
    });

    test.each([
      [
        OrganizationContribution.FAMILY_ALLOWANCE,
        SystemAccountPurpose.FAMILY_ALLOWANCE_DUE,
        SystemAccountPurpose.FAMILY_ALLOWANCE_EXPENSE,
      ],
      [
        OrganizationContribution.OCCUPATIONAL_ACCIDENT_INSURANCE,
        SystemAccountPurpose.ACCIDENT_INSURANCE_DUE,
        SystemAccountPurpose.ACCIDENT_INSURANCE_EXPENSE,
      ],
      [
        OrganizationContribution.NON_OCCUPATIONAL_ACCIDENT_INSURANCE,
        SystemAccountPurpose.ACCIDENT_INSURANCE_DUE,
        SystemAccountPurpose.ACCIDENT_INSURANCE_EXPENSE,
      ],
      [
        OrganizationContribution.SUPPLEMENTARY_ACCIDENT_INSURANCE,
        SystemAccountPurpose.ACCIDENT_INSURANCE_DUE,
        SystemAccountPurpose.ACCIDENT_INSURANCE_EXPENSE,
      ],
      [
        OrganizationContribution.SICKNESS_INSURANCE,
        SystemAccountPurpose.SICKNESS_INSURANCE_DUE,
        SystemAccountPurpose.SICKNESS_INSURANCE_EXPENSE,
      ],
    ])("books the organization %s on %s and %s", (contribution, due, expense) => {
      const postings = buildContributionPostings({
        ...noContributions,
        organizationContributions: [
          { ...chf, contribution, payer: PayslipContributionPayer.EMPLOYER, amount: 10_000n },
        ],
      });

      expect(postings).toEqual([
        debit({ accountId: expense, amount: 10_000n }),
        credit({ accountId: due, amount: 10_000n }),
      ]);
    });

    test("books the occupational pension on the occupational pension accounts", () => {
      const postings = buildContributionPostings({
        ...noContributions,
        individualContributions: [
          {
            ...chf,
            contribution: IndividualContribution.OCCUPATIONAL_PENSION,
            payer: PayslipContributionPayer.EMPLOYER,
            amount: 10_000n,
          },
        ],
      });

      expect(postings).toEqual([
        debit({ accountId: SystemAccountPurpose.OCCUPATIONAL_PENSION_EXPENSE, amount: 10_000n }),
        credit({ accountId: SystemAccountPurpose.OCCUPATIONAL_PENSION_DUE, amount: 10_000n }),
      ]);
    });
  });

  describe("payer", () => {
    test("credits the share of the employee to the due account only", () => {
      const postings = buildContributionPostings({
        ...noContributions,
        statutoryContributions: [
          {
            ...chf,
            contribution: StatutoryContribution.SOCIAL_SECURITY,
            payer: PayslipContributionPayer.EMPLOYEE,
            amount: 31_800n,
          },
        ],
      });

      expect(postings).toEqual([
        credit({ accountId: SystemAccountPurpose.SOCIAL_SECURITY_DUE, amount: 31_800n }),
      ]);
    });

    test("debits the share of the employer as an expense and credits it to the due account", () => {
      const postings = buildContributionPostings({
        ...noContributions,
        statutoryContributions: [
          {
            ...chf,
            contribution: StatutoryContribution.SOCIAL_SECURITY,
            payer: PayslipContributionPayer.EMPLOYER,
            amount: 31_800n,
          },
        ],
      });

      expect(postings).toEqual([
        debit({ accountId: SystemAccountPurpose.SOCIAL_SECURITY_EXPENSE, amount: 31_800n }),
        credit({ accountId: SystemAccountPurpose.SOCIAL_SECURITY_DUE, amount: 31_800n }),
      ]);
    });

    test("books the admin costs as a share of the employer", () => {
      const postings = buildContributionPostings({
        ...noContributions,
        adminCosts: [
          { ...chf, contribution: StatutoryContribution.SOCIAL_SECURITY, amount: 1_216n },
        ],
      });

      expect(postings).toEqual([
        debit({ accountId: SystemAccountPurpose.SOCIAL_SECURITY_EXPENSE, amount: 1_216n }),
        credit({ accountId: SystemAccountPurpose.SOCIAL_SECURITY_DUE, amount: 1_216n }),
      ]);
    });
  });

  describe("sums", () => {
    test("sums the AHV and the ALV of the employee and the employer on the same accounts", () => {
      const postings = buildContributionPostings({
        ...noContributions,
        statutoryContributions: [
          {
            ...chf,
            contribution: StatutoryContribution.SOCIAL_SECURITY,
            payer: PayslipContributionPayer.EMPLOYEE,
            amount: 53_000n,
          },
          {
            ...chf,
            contribution: StatutoryContribution.SOCIAL_SECURITY,
            payer: PayslipContributionPayer.EMPLOYER,
            amount: 53_000n,
          },
          {
            ...chf,
            contribution: StatutoryContribution.UNEMPLOYMENT_INSURANCE,
            payer: PayslipContributionPayer.EMPLOYEE,
            amount: 11_000n,
          },
          {
            ...chf,
            contribution: StatutoryContribution.UNEMPLOYMENT_INSURANCE,
            payer: PayslipContributionPayer.EMPLOYER,
            amount: 11_000n,
          },
        ],
      });

      expect(postings).toHaveLength(2);
      expect(postings).toEqual(
        expect.arrayContaining([
          credit({ accountId: SystemAccountPurpose.SOCIAL_SECURITY_DUE, amount: 128_000n }),
          debit({ accountId: SystemAccountPurpose.SOCIAL_SECURITY_EXPENSE, amount: 64_000n }),
        ]),
      );
    });

    test("sums the admin costs with the AHV of the employer", () => {
      const postings = buildContributionPostings({
        ...noContributions,
        statutoryContributions: [
          {
            ...chf,
            contribution: StatutoryContribution.SOCIAL_SECURITY,
            payer: PayslipContributionPayer.EMPLOYER,
            amount: 53_000n,
          },
        ],
        adminCosts: [
          { ...chf, contribution: StatutoryContribution.SOCIAL_SECURITY, amount: 1_216n },
        ],
      });

      expect(postings).toHaveLength(2);
      expect(postings).toEqual(
        expect.arrayContaining([
          credit({ accountId: SystemAccountPurpose.SOCIAL_SECURITY_DUE, amount: 54_216n }),
          debit({ accountId: SystemAccountPurpose.SOCIAL_SECURITY_EXPENSE, amount: 54_216n }),
        ]),
      );
    });

    test("sums the occupational and non-occupational accident insurances on the same accounts", () => {
      const postings = buildContributionPostings({
        ...noContributions,
        organizationContributions: [
          {
            ...chf,
            contribution: OrganizationContribution.OCCUPATIONAL_ACCIDENT_INSURANCE,
            payer: PayslipContributionPayer.EMPLOYER,
            amount: 6_000n,
          },
          {
            ...chf,
            contribution: OrganizationContribution.NON_OCCUPATIONAL_ACCIDENT_INSURANCE,
            payer: PayslipContributionPayer.EMPLOYEE,
            amount: 9_000n,
          },
        ],
      });

      expect(postings).toHaveLength(2);
      expect(postings).toEqual(
        expect.arrayContaining([
          debit({ accountId: SystemAccountPurpose.ACCIDENT_INSURANCE_EXPENSE, amount: 6_000n }),
          credit({ accountId: SystemAccountPurpose.ACCIDENT_INSURANCE_DUE, amount: 15_000n }),
        ]),
      );
    });

    test("keeps the family allowance of the employee and of the employer in two credits", () => {
      const postings = buildContributionPostings({
        ...noContributions,
        organizationContributions: [
          {
            ...chf,
            contribution: OrganizationContribution.FAMILY_ALLOWANCE,
            payer: PayslipContributionPayer.EMPLOYEE,
            amount: 6_000n,
          },
          {
            ...chf,
            contribution: OrganizationContribution.FAMILY_ALLOWANCE,
            payer: PayslipContributionPayer.EMPLOYER,
            amount: 6_000n,
          },
        ],
      });

      expect(postings).toEqual([
        credit({ accountId: SystemAccountPurpose.FAMILY_ALLOWANCE_DUE, amount: 6_000n }),
        debit({ accountId: SystemAccountPurpose.FAMILY_ALLOWANCE_EXPENSE, amount: 6_000n }),
        credit({ accountId: SystemAccountPurpose.FAMILY_ALLOWANCE_DUE, amount: 6_000n }),
      ]);
    });

    test("keeps the currencies apart", () => {
      const postings = buildContributionPostings({
        ...noContributions,
        statutoryContributions: [
          {
            ...chf,
            contribution: StatutoryContribution.SOCIAL_SECURITY,
            payer: PayslipContributionPayer.EMPLOYEE,
            amount: 31_800n,
          },
          {
            currency: "EUR",
            exchangeRate: 0.9302,
            contribution: StatutoryContribution.SOCIAL_SECURITY,
            payer: PayslipContributionPayer.EMPLOYEE,
            amount: 31_800n,
          },
        ],
      });

      expect(postings).toEqual([
        credit({ accountId: SystemAccountPurpose.SOCIAL_SECURITY_DUE, amount: 31_800n }),
        credit({
          accountId: SystemAccountPurpose.SOCIAL_SECURITY_DUE,
          amount: 31_800n,
          currency: "EUR",
          exchangeRate: 0.9302,
        }),
      ]);
    });

    test("keeps the exchange rates of the same currency apart", () => {
      const postings = buildContributionPostings({
        ...noContributions,
        statutoryContributions: [
          {
            currency: "EUR",
            exchangeRate: 0.93,
            contribution: StatutoryContribution.SOCIAL_SECURITY,
            payer: PayslipContributionPayer.EMPLOYEE,
            amount: 31_800n,
          },
          {
            currency: "EUR",
            exchangeRate: 0.95,
            contribution: StatutoryContribution.SOCIAL_SECURITY,
            payer: PayslipContributionPayer.EMPLOYEE,
            amount: 31_800n,
          },
        ],
      });

      expect(postings).toEqual([
        credit({
          accountId: SystemAccountPurpose.SOCIAL_SECURITY_DUE,
          amount: 31_800n,
          currency: "EUR",
          exchangeRate: 0.93,
        }),
        credit({
          accountId: SystemAccountPurpose.SOCIAL_SECURITY_DUE,
          amount: 31_800n,
          currency: "EUR",
          exchangeRate: 0.95,
        }),
      ]);
    });
  });

  describe("negative sums", () => {
    test("debits the due account for a share of the employee given back", () => {
      const postings = buildContributionPostings({
        ...noContributions,
        statutoryContributions: [
          {
            ...chf,
            contribution: StatutoryContribution.SOCIAL_SECURITY,
            payer: PayslipContributionPayer.EMPLOYEE,
            amount: -2_000n,
          },
        ],
      });

      expect(postings).toEqual([
        debit({ accountId: SystemAccountPurpose.SOCIAL_SECURITY_DUE, amount: 2_000n }),
      ]);
    });

    test("credits the expense and debits the due account for a share of the employer given back", () => {
      const postings = buildContributionPostings({
        ...noContributions,
        statutoryContributions: [
          {
            ...chf,
            contribution: StatutoryContribution.SOCIAL_SECURITY,
            payer: PayslipContributionPayer.EMPLOYER,
            amount: -2_000n,
          },
        ],
      });

      expect(postings).toEqual([
        credit({ accountId: SystemAccountPurpose.SOCIAL_SECURITY_EXPENSE, amount: 2_000n }),
        debit({ accountId: SystemAccountPurpose.SOCIAL_SECURITY_DUE, amount: 2_000n }),
      ]);
    });

    test("keeps a share given back apart from a share owed on the same account", () => {
      const postings = buildContributionPostings({
        ...noContributions,
        statutoryContributions: [
          {
            ...chf,
            contribution: StatutoryContribution.SOCIAL_SECURITY,
            payer: PayslipContributionPayer.EMPLOYEE,
            amount: -2_000n,
          },
          {
            ...chf,
            contribution: StatutoryContribution.UNEMPLOYMENT_INSURANCE,
            payer: PayslipContributionPayer.EMPLOYEE,
            amount: 11_000n,
          },
        ],
      });

      expect(postings).toEqual([
        debit({ accountId: SystemAccountPurpose.SOCIAL_SECURITY_DUE, amount: 2_000n }),
        credit({ accountId: SystemAccountPurpose.SOCIAL_SECURITY_DUE, amount: 11_000n }),
      ]);
    });
  });

  test("returns no posting without contributions", () => {
    expect(buildContributionPostings(noContributions)).toEqual([]);
  });

  test("throws without the system account of a contribution", () => {
    expect(() =>
      buildContributionPostings({
        ...noContributions,
        statutoryContributions: [
          {
            ...chf,
            contribution: StatutoryContribution.SOCIAL_SECURITY,
            payer: PayslipContributionPayer.EMPLOYEE,
            amount: 31_800n,
          },
        ],
        systemAccounts: systemAccounts.filter(
          ({ purpose }) => purpose !== SystemAccountPurpose.SOCIAL_SECURITY_DUE,
        ),
      }),
    ).toThrow();
  });
});
