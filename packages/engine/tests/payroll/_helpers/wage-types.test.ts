import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { envDbUrl } from "@usenullish/nullish-env";
import {
  AccountType,
  WageRecurrence,
  WageTypeContribution,
  WageTypeKind,
} from "@usenullish/nullish-schema/db";
import {
  deleteWageType,
  findWageTypeById,
  insertWageType,
  updateWageType,
} from "../../../src/payroll/_helpers/wage-types";
import {
  createOrganization,
  leafAccountId,
  resetDb,
  seedUsers,
  TEST_MISSING_ID,
  TEST_USER_ID,
} from "../../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("payroll/_helpers/wage-types", () => {
  let organizationId: string;
  let accountId: string;
  let codeIndex = 0;

  const insert = ({
    contributions,
    recurrences = [WageRecurrence.MONTHLY],
  }: {
    contributions: WageTypeContribution[];
    recurrences?: WageRecurrence[];
  }) =>
    db.transaction((tx) =>
      insertWageType({
        tx,
        organizationId,
        values: {
          code: `91${String(codeIndex++).padStart(2, "0")}`,
          name: "Bonus",
          kind: WageTypeKind.EARNING,
          accountId,
          contributions,
          recurrences,
        },
      }),
    );

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);

    organizationId = await createOrganization(db, TEST_USER_ID);
    accountId = await leafAccountId(db, organizationId, AccountType.EXPENSE);
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  describe("insertWageType", () => {
    test("inserts the wage type in the organization with its contributions, sorted", async () => {
      const wageType = await insert({
        contributions: [
          WageTypeContribution.ACCIDENT_INSURANCE,
          WageTypeContribution.SOCIAL_SECURITY,
        ],
      });

      expect(wageType.organizationId).toBe(organizationId);
      expect(wageType.name).toBe("Bonus");
      expect(wageType.contributions).toEqual([
        WageTypeContribution.SOCIAL_SECURITY,
        WageTypeContribution.ACCIDENT_INSURANCE,
      ]);
    });

    test("inserts a wage type without contributions", async () => {
      const wageType = await insert({ contributions: [] });

      expect(wageType.contributions).toEqual([]);
    });

    test("inserts the recurrences, sorted from every month to one time", async () => {
      const wageType = await insert({
        contributions: [],
        recurrences: [WageRecurrence.ONE_TIME, WageRecurrence.MONTHLY, WageRecurrence.YEARLY],
      });

      expect(wageType.recurrences).toEqual([
        WageRecurrence.MONTHLY,
        WageRecurrence.YEARLY,
        WageRecurrence.ONE_TIME,
      ]);
    });

    test("inserts a repeated recurrence once", async () => {
      const wageType = await insert({
        contributions: [],
        recurrences: [WageRecurrence.YEARLY, WageRecurrence.YEARLY],
      });

      expect(wageType.recurrences).toEqual([WageRecurrence.YEARLY]);
    });

    test("inserts a repeated contribution once", async () => {
      const wageType = await insert({
        contributions: [WageTypeContribution.SOCIAL_SECURITY, WageTypeContribution.SOCIAL_SECURITY],
      });

      expect(wageType.contributions).toEqual([WageTypeContribution.SOCIAL_SECURITY]);
    });
  });

  describe("findWageTypeById", () => {
    test("returns the wage type with its contributions", async () => {
      const { id } = await insert({ contributions: [WageTypeContribution.SICKNESS_INSURANCE] });

      const wageType = await db.transaction((tx) => findWageTypeById({ tx, id }));

      expect(wageType?.id).toBe(id);
      expect(wageType?.contributions).toEqual([WageTypeContribution.SICKNESS_INSURANCE]);
      expect(wageType?.recurrences).toEqual([WageRecurrence.MONTHLY]);
    });

    test("returns undefined for a missing wage type", async () => {
      const wageType = await db.transaction((tx) => findWageTypeById({ tx, id: TEST_MISSING_ID }));

      expect(wageType).toBeUndefined();
    });
  });

  describe("updateWageType", () => {
    test("updates the values and keeps the contributions when none are given", async () => {
      const { id } = await insert({ contributions: [WageTypeContribution.SOCIAL_SECURITY] });

      const wageType = await db.transaction((tx) =>
        updateWageType({ tx, id, values: { version: 1, name: "Bonus 2" } }),
      );

      expect(wageType.name).toBe("Bonus 2");
      expect(wageType.contributions).toEqual([WageTypeContribution.SOCIAL_SECURITY]);
      expect(wageType.recurrences).toEqual([WageRecurrence.MONTHLY]);
    });

    test("replaces the recurrences with the given ones", async () => {
      const { id } = await insert({
        contributions: [],
        recurrences: [WageRecurrence.MONTHLY, WageRecurrence.ONE_TIME],
      });

      const wageType = await db.transaction((tx) =>
        updateWageType({
          tx,
          id,
          values: { version: 1, recurrences: [WageRecurrence.YEARLY, WageRecurrence.ONE_TIME] },
        }),
      );

      expect(wageType.recurrences).toEqual([WageRecurrence.YEARLY, WageRecurrence.ONE_TIME]);
    });

    test("replaces the contributions with the given ones", async () => {
      const { id } = await insert({
        contributions: [
          WageTypeContribution.SOCIAL_SECURITY,
          WageTypeContribution.ACCIDENT_INSURANCE,
        ],
      });

      const wageType = await db.transaction((tx) =>
        updateWageType({
          tx,
          id,
          values: {
            version: 1,
            contributions: [
              WageTypeContribution.SOCIAL_SECURITY,
              WageTypeContribution.SICKNESS_INSURANCE,
            ],
          },
        }),
      );

      expect(wageType.contributions).toEqual([
        WageTypeContribution.SOCIAL_SECURITY,
        WageTypeContribution.SICKNESS_INSURANCE,
      ]);
    });

    test("removes every contribution for an empty list", async () => {
      const { id } = await insert({ contributions: [WageTypeContribution.SOCIAL_SECURITY] });

      const wageType = await db.transaction((tx) =>
        updateWageType({ tx, id, values: { version: 1, contributions: [] } }),
      );

      expect(wageType.contributions).toEqual([]);
    });

    test("throws for a missing wage type", async () => {
      await expect(
        db.transaction((tx) =>
          updateWageType({ tx, id: TEST_MISSING_ID, values: { version: 1, name: "Missing" } }),
        ),
      ).rejects.toThrow();
    });
  });

  describe("deleteWageType", () => {
    test("deletes the wage type and returns it with its former contributions", async () => {
      const { id } = await insert({ contributions: [WageTypeContribution.ACCIDENT_INSURANCE] });

      const deleted = await db.transaction((tx) => deleteWageType({ tx, id }));

      expect(deleted?.id).toBe(id);
      expect(deleted?.contributions).toEqual([WageTypeContribution.ACCIDENT_INSURANCE]);
      expect(deleted?.recurrences).toEqual([WageRecurrence.MONTHLY]);
      expect(await db.transaction((tx) => findWageTypeById({ tx, id }))).toBeUndefined();
    });

    test("returns undefined for a missing wage type", async () => {
      const deleted = await db.transaction((tx) => deleteWageType({ tx, id: TEST_MISSING_ID }));

      expect(deleted).toBeUndefined();
    });
  });
});
