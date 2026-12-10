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
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { assertNonNullish } from "@usenullish/nullish-common";
import { envDbUrl } from "@usenullish/nullish-env";
import {
  CivilStatus,
  DbSchema,
  LegalSex,
  OrganizationContribution,
} from "@usenullish/nullish-schema/db";
import {
  DbCollectionEmploymentContributions,
  DbEmploymentContributions,
} from "../../../src/payroll/records/employment-contributions";
import { eq } from "drizzle-orm";
import {
  createOrganization,
  insertEmployment,
  resetDb,
  seedUsers,
  TEST_MISSING_ID,
  TEST_OTHER_USER_ID,
  TEST_USER_ID,
  workingScheduleIdOf,
} from "../../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const employees = DbSchema.Payroll.Employees.EmployeesSchema;
const contributions = DbSchema.Payroll.EmploymentContributions.EmploymentContributionsSchema;

const createEmployee = async (organizationId: string): Promise<string> => {
  const [row] = await db
    .insert(employees)
    .values({
      organizationId,
      lastName: "Muster",
      firstName: "Anne",
      legalSex: LegalSex.FEMALE,
      bornOn: new Date("1990-01-01"),
      nationality: "CH",
      civilStatus: CivilStatus.SINGLE,
      postalCode: "3000",
      city: "Bern",
      country: "CH",
      language: "de",
    })
    .returning();
  assertNonNullish(row);
  return row.id;
};

describe("payroll/records/employment-contributions", () => {
  let orgId: string;
  let workingScheduleId: string;
  let employmentId: string;

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);

    orgId = await createOrganization(db, TEST_USER_ID);
    workingScheduleId = await workingScheduleIdOf(db, orgId);
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  beforeEach(async () => {
    employmentId = await insertEmployment({
      db,
      organizationId: orgId,
      employeeId: await createEmployee(orgId),
      startOn: new Date("2026-01-01"),
      workingScheduleId,
    });
  });

  const store = (userId = TEST_USER_ID) => DbEmploymentContributions.create({ db, userId });

  const collection = (userId = TEST_USER_ID) =>
    DbCollectionEmploymentContributions.create({ db, userId, foreignKeyId: employmentId });

  const accident = {
    contribution: OrganizationContribution.NON_OCCUPATIONAL_ACCIDENT_INSURANCE,
    code: "A1",
  };

  const insertContribution = async (values: typeof accident) => {
    const result = await collection().insert({ values });

    if (result.status === "error") {
      throw result.err;
    }

    return result.result;
  };

  const contributionsOf = async () =>
    await db.select().from(contributions).where(eq(contributions.employmentId, employmentId));

  describe("list", () => {
    test("returns the contributions of the employment", async () => {
      const { id } = await insertContribution(accident);

      const result = await collection().list({
        pagination: { limit: 100, offset: 0 },
        sort: { field: "createdAt", direction: "asc" },
      });

      if (result.status === "error") {
        throw result.err;
      }

      expect(result.result.data.map(({ id }) => id)).toEqual([id]);
    });
  });

  describe("find", () => {
    test("returns the contribution", async () => {
      const { id } = await insertContribution(accident);

      const result = await store().find({ pKey: id });

      expect(result.status === "success" && result.result?.code).toBe("A1");
    });

    test("returns undefined to a user outside the organization", async () => {
      const { id } = await insertContribution(accident);

      const result = await store(TEST_OTHER_USER_ID).find({ pKey: id });

      expect(result.status === "success" && result.result).toBeUndefined();
    });
  });

  describe("insert", () => {
    test("adds a contribution to the employment", async () => {
      const contribution = await insertContribution(accident);

      expect(contribution).toMatchObject({ organizationId: orgId, employmentId, ...accident });
    });

    test("adds two codes of the same contribution", async () => {
      await insertContribution(accident);
      await insertContribution({ ...accident, code: "A2" });

      expect(await contributionsOf()).toHaveLength(2);
    });

    describe("errors", () => {
      let consoleErrorSpy: ReturnType<typeof spyOn>;

      beforeEach(() => {
        consoleErrorSpy = spyOn(console, "error").mockImplementation(() => {});
      });

      afterEach(() => {
        consoleErrorSpy.mockRestore();
      });

      test("returns an error for the same contribution and code twice", async () => {
        await insertContribution(accident);

        const result = await collection().insert({ values: accident });

        expect(result.status).toBe("error");
      });
    });
  });

  describe("delete", () => {
    test("deletes the contribution", async () => {
      const { id } = await insertContribution(accident);

      const result = await store().delete({ pKey: id });

      expect(result.status === "success" && result.result?.id).toBe(id);
      expect(await contributionsOf()).toHaveLength(0);
    });

    test("returns undefined when nothing matches", async () => {
      const result = await store().delete({ pKey: TEST_MISSING_ID });

      expect(result.status === "success" && result.result).toBeUndefined();
    });
  });
});
