import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { assertNonNullish } from "@usenullish/nullish-common";
import { envDbUrl } from "@usenullish/nullish-env";
import {
  ContributionPayer,
  DbSchema,
  OrganizationContribution,
} from "@usenullish/nullish-schema/db";
import { listOrganizationContributionRates } from "../../../src/payroll/_helpers/organization-contribution-rates";
import { createOrganization, resetDb, seedUsers, TEST_USER_ID } from "../../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const rates = DbSchema.Payroll.OrganizationContributionRates.OrganizationContributionRatesSchema;

describe("payroll/_helpers/organization-contribution-rates", () => {
  let fakRateId: string;
  let ktgRateId: string;

  const createRate = async ({
    organizationId,
    contribution,
  }: {
    organizationId: string;
    contribution: OrganizationContribution;
  }): Promise<string> => {
    const [row] = await db
      .insert(rates)
      .values({
        organizationId,
        contribution,
        payer: ContributionPayer.EMPLOYER,
        rate: 1.6,
        startOn: new Date("2026-01-01"),
      })
      .returning();
    assertNonNullish(row);
    return row.id;
  };

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);

    const organizationId = await createOrganization(db, TEST_USER_ID);

    fakRateId = await createRate({
      organizationId,
      contribution: OrganizationContribution.FAMILY_ALLOWANCE,
    });
    ktgRateId = await createRate({
      organizationId,
      contribution: OrganizationContribution.SICKNESS_INSURANCE,
    });
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  describe("listOrganizationContributionRates", () => {
    test("returns the rates of the ids", async () => {
      const listed = await db.transaction((tx) =>
        listOrganizationContributionRates({ tx, ids: [fakRateId] }),
      );

      expect(listed.map(({ id, contribution }) => ({ id, contribution }))).toEqual([
        { id: fakRateId, contribution: OrganizationContribution.FAMILY_ALLOWANCE },
      ]);
    });

    test("returns every rate of several ids", async () => {
      const listed = await db.transaction((tx) =>
        listOrganizationContributionRates({ tx, ids: [fakRateId, ktgRateId] }),
      );

      expect(listed.map(({ id }) => id).toSorted()).toEqual([fakRateId, ktgRateId].toSorted());
    });

    test("returns nothing for an id without rate", async () => {
      const listed = await db.transaction((tx) =>
        listOrganizationContributionRates({ tx, ids: [crypto.randomUUID()] }),
      );

      expect(listed).toEqual([]);
    });
  });
});
