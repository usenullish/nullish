import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  spyOn,
  test,
} from "bun:test";
import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { assertNonNullish, InvalidArrayLengthError } from "@usenullish/nullish-common";
import {
  AccountType,
  DbSchema,
  SalaryCertificateBox,
  WageRecurrence,
  WageTypeContribution,
  WageTypeKind,
} from "@usenullish/nullish-schema/db";
import { DbCollectionWageTypes, DbWageTypes } from "../../../src/payroll/composites/wage-types";
import { envDbUrl } from "@usenullish/nullish-env";
import {
  createOrganization,
  leafAccountId,
  resetDb,
  seedUsers,
  TEST_MISSING_ID,
  TEST_OTHER_USER_ID,
  TEST_USER_ID,
} from "../../_test-utils";

const wageTypes = DbSchema.Payroll.WageTypes.WageTypesSchema;
const wageTypeContributions = DbSchema.Payroll.WageTypes.WageTypeContributionsSchema;

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("payroll/composites/wage-types", () => {
  let orgId: string;
  let otherOrgId: string;
  let accountId: string;
  let otherAccountId: string;
  let store: DbWageTypes;
  let collectionStore: DbCollectionWageTypes;

  const seedWageType = async ({
    organizationId,
    code,
    account,
    contributions,
  }: {
    organizationId: string;
    code: string;
    account: string;
    contributions: WageTypeContribution[];
  }): Promise<string> => {
    const [row] = await db
      .insert(wageTypes)
      .values({ organizationId, code, kind: WageTypeKind.EARNING, accountId: account })
      .returning();
    assertNonNullish(row);

    await Promise.all(
      contributions.map((contribution) =>
        db
          .insert(wageTypeContributions)
          .values({ organizationId, wageTypeId: row.id, contribution }),
      ),
    );

    return row.id;
  };

  const seededWageTypeId = async ({
    organizationId,
    code,
  }: {
    organizationId: string;
    code: string;
  }): Promise<string> => {
    const [row] = await db
      .select({ id: wageTypes.id })
      .from(wageTypes)
      .where(and(eq(wageTypes.organizationId, organizationId), eq(wageTypes.code, code)));
    assertNonNullish(row);
    return row.id;
  };

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);

    orgId = await createOrganization(db, TEST_USER_ID);
    otherOrgId = await createOrganization(db, TEST_OTHER_USER_ID);

    accountId = await leafAccountId(db, orgId, AccountType.EXPENSE);
    otherAccountId = await leafAccountId(db, otherOrgId, AccountType.EXPENSE);

    store = DbWageTypes.create({ db, userId: TEST_USER_ID });
    collectionStore = DbCollectionWageTypes.create({
      db,
      userId: TEST_USER_ID,
      foreignKeyId: orgId,
    });
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  describe("find", () => {
    let wageTypeId: string;
    let otherWageTypeId: string;

    beforeAll(async () => {
      wageTypeId = await seedWageType({
        organizationId: orgId,
        code: "9101",
        account: accountId,
        contributions: [
          WageTypeContribution.SICKNESS_INSURANCE,
          WageTypeContribution.SOCIAL_SECURITY,
        ],
      });
      otherWageTypeId = await seedWageType({
        organizationId: otherOrgId,
        code: "9101",
        account: otherAccountId,
        contributions: [],
      });
    });

    test("returns the wage type with its contributions", async () => {
      const result = await store.find({ pKey: wageTypeId });

      if (result.status === "error") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.result?.id).toBe(wageTypeId);
      expect(result.result?.code).toBe("9101");
      expect(result.result?.contributions).toEqual([
        WageTypeContribution.SOCIAL_SECURITY,
        WageTypeContribution.SICKNESS_INSURANCE,
      ]);
    });

    test("resolves to undefined for a wage type of another organization", async () => {
      const result = await store.find({ pKey: otherWageTypeId });

      expect(result).toEqual({ status: "success", result: undefined });
    });

    test("resolves to undefined when nothing matches", async () => {
      const result = await store.find({ pKey: TEST_MISSING_ID });

      expect(result).toEqual({ status: "success", result: undefined });
    });
  });

  describe("insert", () => {
    test("stamps the organization id and inserts the contributions", async () => {
      const result = await collectionStore.insert({
        values: {
          code: "9201",
          name: "Night bonus",
          kind: WageTypeKind.EARNING,
          inGrossSalary: true,
          salaryCertificateBox: SalaryCertificateBox.BOX_1,
          accountId,
          contributions: [
            WageTypeContribution.SOCIAL_SECURITY,
            WageTypeContribution.ACCIDENT_INSURANCE,
          ],
          recurrences: [WageRecurrence.MONTHLY],
        },
      });

      if (result.status === "error") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.result.organizationId).toBe(orgId);
      expect(result.result.name).toBe("Night bonus");
      expect(result.result.inGrossSalary).toBeTrue();
      expect(result.result.version).toBe(1);
      expect(result.result.contributions).toEqual([
        WageTypeContribution.SOCIAL_SECURITY,
        WageTypeContribution.ACCIDENT_INSURANCE,
      ]);

      const found = await store.find({ pKey: result.result.id });

      expect(found).toEqual({ status: "success", result: result.result });
    });

    test("inserts a wage type without contributions", async () => {
      const result = await collectionStore.insert({
        values: {
          code: "9202",
          kind: WageTypeKind.DEDUCTION,
          accountId,
          contributions: [],
          recurrences: [WageRecurrence.MONTHLY],
        },
      });

      if (result.status === "error") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.result.name).toBeNull();
      expect(result.result.salaryCertificateBox).toBeNull();
      expect(result.result.contributions).toEqual([]);
    });

    describe("errors", () => {
      let consoleErrorSpy: ReturnType<typeof spyOn>;

      beforeEach(() => {
        consoleErrorSpy = spyOn(console, "error").mockImplementation(() => {});
      });

      afterEach(() => {
        consoleErrorSpy.mockRestore();
      });

      test("returns an error for a code already used", async () => {
        const result = await collectionStore.insert({
          values: {
            code: "1000",
            kind: WageTypeKind.EARNING,
            accountId,
            contributions: [WageTypeContribution.SOCIAL_SECURITY],
            recurrences: [WageRecurrence.MONTHLY],
          },
        });

        expect(result.status).toBe("error");
      });

      test("returns an error for an account of another organization and inserts nothing", async () => {
        const result = await collectionStore.insert({
          values: {
            code: "9203",
            kind: WageTypeKind.EARNING,
            accountId: otherAccountId,
            contributions: [WageTypeContribution.SOCIAL_SECURITY],
            recurrences: [WageRecurrence.MONTHLY],
          },
        });

        expect(result.status).toBe("error");

        const rows = await db.select().from(wageTypes).where(eq(wageTypes.code, "9203"));

        expect(rows).toEqual([]);
      });

      test("returns an error when the caller is not a member of the organization", async () => {
        const outsiderStore = DbCollectionWageTypes.create({
          db,
          userId: TEST_OTHER_USER_ID,
          foreignKeyId: orgId,
        });

        const result = await outsiderStore.insert({
          values: {
            code: "9204",
            kind: WageTypeKind.EARNING,
            accountId,
            contributions: [],
            recurrences: [WageRecurrence.MONTHLY],
          },
        });

        expect(result.status).toBe("error");
      });
    });
  });

  describe("update", () => {
    let wageTypeId: string;
    let otherWageTypeId: string;

    beforeEach(async () => {
      await db.delete(wageTypes).where(eq(wageTypes.code, "9301"));

      wageTypeId = await seedWageType({
        organizationId: orgId,
        code: "9301",
        account: accountId,
        contributions: [
          WageTypeContribution.SOCIAL_SECURITY,
          WageTypeContribution.ACCIDENT_INSURANCE,
        ],
      });
      otherWageTypeId = await seedWageType({
        organizationId: otherOrgId,
        code: "9301",
        account: otherAccountId,
        contributions: [WageTypeContribution.SOCIAL_SECURITY],
      });
    });

    test("changes the wage type and bumps the version", async () => {
      const result = await store.update({
        pKey: wageTypeId,
        values: { version: 1, name: "Shift bonus", inGrossSalary: true },
      });

      if (result.status === "error") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.result.name).toBe("Shift bonus");
      expect(result.result.inGrossSalary).toBeTrue();
      expect(result.result.version).toBe(2);
    });

    test("keeps the contributions when they are not provided", async () => {
      const result = await store.update({
        pKey: wageTypeId,
        values: { version: 1, name: "Shift bonus" },
      });

      if (result.status === "error") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.result.contributions).toEqual([
        WageTypeContribution.SOCIAL_SECURITY,
        WageTypeContribution.ACCIDENT_INSURANCE,
      ]);
    });

    test("removes the contributions no longer ticked and adds the new ones", async () => {
      const result = await store.update({
        pKey: wageTypeId,
        values: {
          version: 1,
          contributions: [
            WageTypeContribution.SOCIAL_SECURITY,
            WageTypeContribution.SICKNESS_INSURANCE,
          ],
        },
      });

      if (result.status === "error") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.result.contributions).toEqual([
        WageTypeContribution.SOCIAL_SECURITY,
        WageTypeContribution.SICKNESS_INSURANCE,
      ]);

      const rows = await db
        .select({ contribution: wageTypeContributions.contribution })
        .from(wageTypeContributions)
        .where(eq(wageTypeContributions.wageTypeId, wageTypeId));

      expect(rows.map(({ contribution }) => contribution).toSorted()).toEqual([
        WageTypeContribution.SICKNESS_INSURANCE,
        WageTypeContribution.SOCIAL_SECURITY,
      ]);
    });

    test("removes all the contributions when none is ticked", async () => {
      const result = await store.update({
        pKey: wageTypeId,
        values: { version: 1, contributions: [] },
      });

      if (result.status === "error") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.result.contributions).toEqual([]);
    });

    test("leaves the contributions of another organization's wage type untouched", async () => {
      await store.update({
        pKey: wageTypeId,
        values: { version: 1, contributions: [] },
      });

      const rows = await db
        .select({ contribution: wageTypeContributions.contribution })
        .from(wageTypeContributions)
        .where(eq(wageTypeContributions.wageTypeId, otherWageTypeId));

      expect(rows).toEqual([{ contribution: WageTypeContribution.SOCIAL_SECURITY }]);
    });

    describe("errors", () => {
      let consoleErrorSpy: ReturnType<typeof spyOn>;

      beforeEach(() => {
        consoleErrorSpy = spyOn(console, "error").mockImplementation(() => {});
      });

      afterEach(() => {
        consoleErrorSpy.mockRestore();
      });

      test("returns an error on a stale version and keeps the contributions", async () => {
        const result = await store.update({
          pKey: wageTypeId,
          values: { version: 999, contributions: [] },
        });

        expect(result.status).toBe("error");

        const found = await store.find({ pKey: wageTypeId });

        if (found.status === "error") {
          expect(true).toBeFalse();
          return;
        }

        expect(found.result?.contributions).toEqual([
          WageTypeContribution.SOCIAL_SECURITY,
          WageTypeContribution.ACCIDENT_INSURANCE,
        ]);
      });

      test("errors with InvalidArrayLengthError when the id matches nothing", async () => {
        const result = await store.update({
          pKey: TEST_MISSING_ID,
          values: { version: 1, name: "Shift bonus" },
        });

        if (result.status === "success") {
          expect(true).toBeFalse();
          return;
        }

        expect(result.err).toBeInstanceOf(InvalidArrayLengthError);
      });

      test("errors with InvalidArrayLengthError for a wage type of another organization", async () => {
        const result = await store.update({
          pKey: otherWageTypeId,
          values: { version: 1, contributions: [] },
        });

        if (result.status === "success") {
          expect(true).toBeFalse();
          return;
        }

        expect(result.err).toBeInstanceOf(InvalidArrayLengthError);
      });
    });
  });

  describe("delete", () => {
    test("deletes a wage type with its contributions and returns it", async () => {
      const wageTypeId = await seedWageType({
        organizationId: orgId,
        code: "9401",
        account: accountId,
        contributions: [WageTypeContribution.ACCIDENT_INSURANCE],
      });

      const result = await store.delete({ pKey: wageTypeId });

      if (result.status === "error") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.result?.id).toBe(wageTypeId);
      expect(result.result?.contributions).toEqual([WageTypeContribution.ACCIDENT_INSURANCE]);

      const rows = await db
        .select()
        .from(wageTypeContributions)
        .where(eq(wageTypeContributions.wageTypeId, wageTypeId));

      expect(rows).toEqual([]);
      expect(await store.find({ pKey: wageTypeId })).toEqual({
        status: "success",
        result: undefined,
      });
    });

    test("resolves to undefined and keeps a wage type of another organization", async () => {
      const otherWageTypeId = await seedWageType({
        organizationId: otherOrgId,
        code: "9402",
        account: otherAccountId,
        contributions: [WageTypeContribution.SOCIAL_SECURITY],
      });

      const result = await store.delete({ pKey: otherWageTypeId });

      expect(result).toEqual({ status: "success", result: undefined });

      const rows = await db
        .select()
        .from(wageTypeContributions)
        .where(eq(wageTypeContributions.wageTypeId, otherWageTypeId));

      expect(rows).toHaveLength(1);
    });

    test("resolves to undefined when nothing matches", async () => {
      const result = await store.delete({ pKey: TEST_MISSING_ID });

      expect(result).toEqual({ status: "success", result: undefined });
    });

    describe("errors", () => {
      let consoleErrorSpy: ReturnType<typeof spyOn>;

      beforeEach(() => {
        consoleErrorSpy = spyOn(console, "error").mockImplementation(() => {});
      });

      afterEach(() => {
        consoleErrorSpy.mockRestore();
      });

      test("returns an error for a system wage type and keeps it", async () => {
        const wageTypeId = await seededWageTypeId({ organizationId: orgId, code: "5010" });

        const result = await store.delete({ pKey: wageTypeId });

        expect(result.status).toBe("error");

        const found = await store.find({ pKey: wageTypeId });

        if (found.status === "error") {
          expect(true).toBeFalse();
          return;
        }

        expect(found.result?.id).toBe(wageTypeId);
      });
    });
  });
});
