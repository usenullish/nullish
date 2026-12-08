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
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { assertNonNullish, InvalidArrayLengthError } from "@usenullish/nullish-common";
import {
  ContributionPayer,
  DbSchema,
  LegalSex,
  OrganizationContribution,
} from "@usenullish/nullish-schema/db";
import {
  DbCollectionOrganizationContributionRates,
  DbOrganizationContributionRates,
} from "../../../src/payroll/records/organization-contribution-rates";
import { envDbUrl } from "@usenullish/nullish-env";
import {
  createOrganization,
  resetDb,
  seedUsers,
  TEST_MISSING_ID,
  TEST_OTHER_USER_ID,
  TEST_USER_ID,
} from "../../_test-utils";

const rates = DbSchema.Payroll.OrganizationContributionRates.OrganizationContributionRatesSchema;

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const seedRate = async (organizationId: string): Promise<string> => {
  const [row] = await db
    .insert(rates)
    .values({
      organizationId,
      contribution: OrganizationContribution.FAMILY_ALLOWANCE,
      payer: ContributionPayer.EMPLOYER,
      rate: 1.6,
      startOn: new Date("2026-01-01"),
    })
    .returning();
  assertNonNullish(row);
  return row.id;
};

describe("organization-contribution-rates", () => {
  let orgId: string;
  let otherOrgId: string;
  let store: DbOrganizationContributionRates;
  let collectionStore: DbCollectionOrganizationContributionRates;
  let rateId: string;
  let otherRateId: string;

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);

    orgId = await createOrganization(db, TEST_USER_ID);
    otherOrgId = await createOrganization(db, TEST_OTHER_USER_ID);

    store = DbOrganizationContributionRates.create({ db, userId: TEST_USER_ID });
    collectionStore = DbCollectionOrganizationContributionRates.create({
      db,
      userId: TEST_USER_ID,
      foreignKeyId: orgId,
    });
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  beforeEach(async () => {
    await db.execute(sql`TRUNCATE payroll.organization_contribution_rates CASCADE;`);
    rateId = await seedRate(orgId);
    otherRateId = await seedRate(otherOrgId);
  });

  describe("findById", () => {
    test("returns the rate of the caller's organization", async () => {
      const result = await store.find({ pKey: rateId });

      if (result.status === "error") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.result?.id).toBe(rateId);
      expect(result.result?.organizationId).toBe(orgId);
    });

    test("resolves to undefined for a rate of another organization", async () => {
      const result = await store.find({ pKey: otherRateId });

      expect(result).toEqual({ status: "success", result: undefined });
    });

    test("resolves to undefined when nothing matches", async () => {
      const result = await store.find({ pKey: TEST_MISSING_ID });

      expect(result).toEqual({ status: "success", result: undefined });
    });
  });

  describe("update", () => {
    test("changes the rate and bumps the version", async () => {
      const result = await store.update({
        pKey: rateId,
        values: { version: 1, rate: 1.7, endOn: new Date("2026-12-31") },
      });

      if (result.status === "error") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.result.rate).toBe(1.7);
      expect(result.result.endOn).toEqual(new Date("2026-12-31"));
      expect(result.result.version).toBe(2);
    });

    test("returns an error Result on a stale version", async () => {
      const result = await store.update({
        pKey: rateId,
        values: { version: 999, rate: 1.7 },
      });

      expect(result.status).toBe("error");
    });

    test("errors with InvalidArrayLengthError when the id matches nothing", async () => {
      const result = await store.update({
        pKey: TEST_MISSING_ID,
        values: { version: 1, rate: 1.7 },
      });

      if (result.status === "success") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.err).toBeInstanceOf(InvalidArrayLengthError);
    });

    test("errors with InvalidArrayLengthError for a rate of another organization", async () => {
      const result = await store.update({
        pKey: otherRateId,
        values: { version: 1, rate: 1.7 },
      });

      if (result.status === "success") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.err).toBeInstanceOf(InvalidArrayLengthError);
    });
  });

  describe("delete", () => {
    test("deletes a rate and returns it", async () => {
      const result = await store.delete({ pKey: rateId });

      if (result.status === "error") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.result?.id).toBe(rateId);
      expect(await store.find({ pKey: rateId })).toEqual({
        status: "success",
        result: undefined,
      });
    });

    test("resolves to undefined and keeps a rate of another organization", async () => {
      const result = await store.delete({ pKey: otherRateId });

      expect(result).toEqual({ status: "success", result: undefined });

      const found = await DbOrganizationContributionRates.create({
        db,
        userId: TEST_OTHER_USER_ID,
      }).find({ pKey: otherRateId });

      if (found.status === "error") {
        expect(true).toBeFalse();
        return;
      }

      expect(found.result?.id).toBe(otherRateId);
    });

    test("resolves to undefined when nothing matches", async () => {
      const result = await store.delete({ pKey: TEST_MISSING_ID });

      expect(result).toEqual({ status: "success", result: undefined });
    });
  });

  describe("list", () => {
    test("returns only the rates of the parent organization", async () => {
      const result = await collectionStore.list({
        pagination: { limit: 100, offset: 0 },
        sort: { field: "createdAt", direction: "asc" },
      });

      if (result.status === "error") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.result.data).toHaveLength(1);
      expect(result.result.data[0]?.id).toBe(rateId);
      expect(result.result.data[0]?.organizationId).toBe(orgId);
    });
  });

  describe("insert", () => {
    test("stamps the parent organization id and returns the rate parsed", async () => {
      const result = await collectionStore.insert({
        values: {
          contribution: OrganizationContribution.SICKNESS_INSURANCE,
          code: "A1",
          legalSex: LegalSex.FEMALE,
          payer: ContributionPayer.EMPLOYEE,
          rate: 0.5,
          annualMinSalary: 100000n,
          annualMaxSalary: 30000000n,
          startOn: new Date("2026-01-01"),
          endOn: new Date("2026-12-31"),
        },
      });

      if (result.status === "error") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.result.organizationId).toBe(orgId);
      expect(result.result.contribution).toBe(OrganizationContribution.SICKNESS_INSURANCE);
      expect(result.result.code).toBe("A1");
      expect(result.result.legalSex).toBe(LegalSex.FEMALE);
      expect(result.result.payer).toBe(ContributionPayer.EMPLOYEE);
      expect(result.result.annualMinSalary).toBe(100000n);
      expect(result.result.annualMaxSalary).toBe(30000000n);
      expect(result.result.startOn).toEqual(new Date("2026-01-01"));
      expect(result.result.endOn).toEqual(new Date("2026-12-31"));
      expect(result.result.version).toBe(1);
    });

    test("leaves the optional fields empty", async () => {
      const result = await collectionStore.insert({
        values: {
          contribution: OrganizationContribution.OCCUPATIONAL_ACCIDENT_INSURANCE,
          payer: ContributionPayer.EMPLOYER,
          rate: 0.8,
          startOn: new Date("2026-01-01"),
        },
      });

      if (result.status === "error") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.result.code).toBeNull();
      expect(result.result.legalSex).toBeNull();
      expect(result.result.annualMinSalary).toBeNull();
      expect(result.result.annualMaxSalary).toBeNull();
      expect(result.result.endOn).toBeNull();
    });

    describe("errors", () => {
      let consoleErrorSpy: ReturnType<typeof spyOn>;

      beforeEach(() => {
        consoleErrorSpy = spyOn(console, "error").mockImplementation(() => {});
      });

      afterEach(() => {
        consoleErrorSpy.mockRestore();
      });

      test("returns an error for a rate overlapping another of the same contribution", async () => {
        const result = await collectionStore.insert({
          values: {
            contribution: OrganizationContribution.FAMILY_ALLOWANCE,
            payer: ContributionPayer.EMPLOYER,
            rate: 1.7,
            startOn: new Date("2026-06-01"),
          },
        });

        expect(result.status).toBe("error");
      });

      test("returns an error when the caller is not a member of the organization", async () => {
        const outsiderStore = DbCollectionOrganizationContributionRates.create({
          db,
          userId: TEST_OTHER_USER_ID,
          foreignKeyId: orgId,
        });

        const result = await outsiderStore.insert({
          values: {
            contribution: OrganizationContribution.OCCUPATIONAL_ACCIDENT_INSURANCE,
            payer: ContributionPayer.EMPLOYER,
            rate: 0.8,
            startOn: new Date("2026-01-01"),
          },
        });

        expect(result.status).toBe("error");
      });
    });
  });
});
