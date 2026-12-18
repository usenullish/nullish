import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import type { Nullable } from "@usenullish/nullish-common";
import { envDbUrl } from "@usenullish/nullish-env";
import { baseCurrencySql } from "@usenullish/nullish-queries";
import {
  castCurrencyValue,
  ContributionPayer,
  DbSchema,
  OrganizationContribution,
} from "@usenullish/nullish-schema/db";
import { eq, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import {
  createBatch,
  createEmployee,
  createEmployment,
  createOrganization,
  createPayslip,
  resetDb,
  seedUser,
} from "../../../../_test-utils";
import {
  convertBetweenCurrencies,
  convertToPayslipCurrency,
} from "../../../../../src/jobs/workers/draft-payslips/_helpers/_currency";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const accountingSettings = DbSchema.Core.Accounting.AccountingSettingsSchema;
const currencies = DbSchema.Core.Currencies.CurrenciesSchema;
const toCurrencies = alias(currencies, "to_currencies");
const payslips = DbSchema.Payroll.Payslips.PayslipsSchema;
const organizationContributionRates =
  DbSchema.Payroll.OrganizationContributionRates.OrganizationContributionRatesSchema;

describe("currency helpers", () => {
  beforeAll(async () => {
    await resetDb({ db });
    await seedUser({ db });
  });

  afterAll(async () => {
    await resetDb({ db });
    await client.close();
  });

  describe("convertToPayslipCurrency", () => {
    const convert = async ({
      amount,
      currency,
      exchangeRate,
    }: {
      amount: Nullable<bigint>;
      currency: string;
      exchangeRate: number;
    }) => {
      const organizationId = await createOrganization({ db, withAddress: false });
      await db.insert(organizationContributionRates).values({
        organizationId,
        contribution: OrganizationContribution.SICKNESS_INSURANCE,
        code: "A1",
        startOn: new Date("2026-01-01"),
        payer: ContributionPayer.EMPLOYEE_AND_EMPLOYER,
        rate: 1,
        annualMaxSalary: amount,
      });
      const { employmentId, positionId } = await createEmployment({
        db,
        organizationId,
        employeeId: await createEmployee({ db, organizationId }),
        startOn: new Date("2025-01-01"),
        endOn: null,
      });
      const payslipId = await createPayslip({
        db,
        organizationId,
        batchId: await createBatch({ db, organizationId }),
        employmentId,
        positionId,
        currency,
        exchangeRate,
      });

      const [row] = await db
        .select({
          amount: convertToPayslipCurrency({
            amount: organizationContributionRates.annualMaxSalary,
          }),
        })
        .from(payslips)
        .innerJoin(currencies, eq(currencies.code, payslips.currency))
        .innerJoin(
          accountingSettings,
          eq(accountingSettings.organizationId, payslips.organizationId),
        )
        .innerJoin(
          baseCurrencySql.table,
          eq(baseCurrencySql.table.code, accountingSettings.baseCurrency),
        )
        .innerJoin(
          organizationContributionRates,
          eq(organizationContributionRates.organizationId, payslips.organizationId),
        )
        .where(eq(payslips.id, payslipId));
      return row?.amount;
    };

    test("keeps an amount in the base currency", async () => {
      expect(await convert({ amount: 14_820_000n, currency: "CHF", exchangeRate: 1 })).toBe(
        14_820_000n,
      );
    });

    test("converts an amount to a currency with the same decimals", async () => {
      expect(await convert({ amount: 14_820_000n, currency: "EUR", exchangeRate: 0.93 })).toBe(
        15_935_484n,
      );
    });

    test("converts an amount to a currency with fewer decimals", async () => {
      expect(await convert({ amount: 100_000n, currency: "JPY", exchangeRate: 0.0055 })).toBe(
        181_818n,
      );
    });

    test("keeps no amount as null", async () => {
      expect(await convert({ amount: null, currency: "EUR", exchangeRate: 0.93 })).toBeNull();
    });
  });

  describe("convertBetweenCurrencies", () => {
    type Currency = { currency: string; exchangeRate: number };

    const convert = async ({
      amount,
      from,
      to,
    }: {
      amount: bigint;
      from: Currency;
      to: Currency;
    }) => {
      const [row] = await db
        .select({
          amount: castCurrencyValue(
            convertBetweenCurrencies({
              amount: sql`${amount.toString()}::numeric`,
              from: {
                exchangeRate: sql`${from.exchangeRate.toString()}::numeric`,
                decimals: currencies.decimals,
              },
              to: {
                exchangeRate: sql`${to.exchangeRate.toString()}::numeric`,
                decimals: toCurrencies.decimals,
              },
            }),
          ),
        })
        .from(currencies)
        .innerJoin(toCurrencies, eq(toCurrencies.code, to.currency))
        .where(eq(currencies.code, from.currency));
      return row?.amount;
    };

    const chf = { currency: "CHF", exchangeRate: 1 };
    const eur = { currency: "EUR", exchangeRate: 0.93 };
    const jpy = { currency: "JPY", exchangeRate: 0.0055 };

    test("keeps an amount in the same currency at the same rate", async () => {
      expect(await convert({ amount: 12_345n, from: eur, to: eur })).toBe(12_345n);
    });

    test("converts an amount in the same currency at another rate", async () => {
      expect(
        await convert({ amount: 100_000n, from: { ...eur, exchangeRate: 0.96 }, to: eur }),
      ).toBe(103_226n);
    });

    test("converts an amount from the base currency", async () => {
      expect(await convert({ amount: 100_000n, from: chf, to: eur })).toBe(107_527n);
    });

    test("converts an amount to the base currency", async () => {
      expect(await convert({ amount: 10_000n, from: eur, to: chf })).toBe(9_300n);
    });

    test("converts an amount to a currency with fewer decimals", async () => {
      expect(await convert({ amount: 100_000n, from: chf, to: jpy })).toBe(181_818n);
    });

    test("converts an amount to a currency with more decimals", async () => {
      expect(await convert({ amount: 1_000n, from: jpy, to: chf })).toBe(550n);
    });
  });
});
