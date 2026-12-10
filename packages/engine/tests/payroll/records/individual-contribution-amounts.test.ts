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
  ContributionPayer,
  ContributionPeriodicity,
  DbSchema,
  IndividualContribution,
  LegalSex,
} from "@usenullish/nullish-schema/db";
import {
  DbCollectionIndividualContributionAmounts,
  DbIndividualContributionAmounts,
} from "../../../src/payroll/records/individual-contribution-amounts";
import { asc, eq } from "drizzle-orm";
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
const amounts = DbSchema.Payroll.IndividualContributionAmounts.IndividualContributionAmountsSchema;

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

describe("payroll/records/individual-contribution-amounts", () => {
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

  const store = (userId = TEST_USER_ID) => DbIndividualContributionAmounts.create({ db, userId });

  const collection = (userId = TEST_USER_ID) =>
    DbCollectionIndividualContributionAmounts.create({ db, userId, foreignKeyId: employmentId });

  const pension = {
    contribution: IndividualContribution.OCCUPATIONAL_PENSION,
    code: "BVG1",
    payer: ContributionPayer.EMPLOYEE,
    startOn: new Date("2026-01-01"),
    amount: 25000n,
    periodicity: ContributionPeriodicity.MONTHLY,
    currency: "CHF",
  };

  const raise = {
    ...pension,
    startOn: new Date("2026-07-01"),
    amount: 30000n,
  };

  const insertAmount = async (values: typeof pension) => {
    const result = await collection().insert({ values });

    if (result.status === "error") {
      throw result.err;
    }

    return result.result;
  };

  const amountsOf = async () =>
    await db
      .select()
      .from(amounts)
      .where(eq(amounts.employmentId, employmentId))
      .orderBy(asc(amounts.startOn));

  const endAmount = async ({ id, version }: { id: string; version: number }) => {
    const result = await store().update({
      pKey: id,
      values: { version, endOn: new Date("2026-06-30") },
    });

    if (result.status === "error") {
      throw result.err;
    }
  };

  describe("list", () => {
    test("returns the amounts of the employment", async () => {
      const { id } = await insertAmount(pension);

      const result = await collection().list({
        pagination: { limit: 100, offset: 0 },
        sort: { field: "startOn", direction: "asc" },
      });

      if (result.status === "error") {
        throw result.err;
      }

      expect(result.result.data.map(({ id }) => id)).toEqual([id]);
    });

    describe("filters", () => {
      const list = async (filters?: { includeEnded: boolean }) => {
        const result = await collection().list({
          pagination: { limit: 100, offset: 0 },
          sort: { field: "startOn", direction: "asc" },
          filters,
        });

        if (result.status === "error") {
          throw result.err;
        }

        return result.result.data.map(({ id }) => id);
      };

      const endedAndActive = async () => {
        const ended = await insertAmount(pension);

        await endAmount(ended);

        const { id: activeId } = await insertAmount(raise);

        return { endedId: ended.id, activeId };
      };

      test("returns only the active amounts by default", async () => {
        const { activeId } = await endedAndActive();

        expect(await list()).toEqual([activeId]);
      });

      test("returns only the active amounts when ended are not included", async () => {
        const { activeId } = await endedAndActive();

        expect(await list({ includeEnded: false })).toEqual([activeId]);
      });

      test("returns all the amounts when ended are included", async () => {
        const { endedId, activeId } = await endedAndActive();

        expect(await list({ includeEnded: true })).toEqual([endedId, activeId]);
      });
    });
  });

  describe("find", () => {
    test("returns the amount", async () => {
      const { id } = await insertAmount(pension);

      const result = await store().find({ pKey: id });

      expect(result.status === "success" && result.result?.amount).toBe(25000n);
    });

    test("returns undefined to a user outside the organization", async () => {
      const { id } = await insertAmount(pension);

      const result = await store(TEST_OTHER_USER_ID).find({ pKey: id });

      expect(result.status === "success" && result.result).toBeUndefined();
    });

    test("returns undefined when nothing matches", async () => {
      const result = await store().find({ pKey: TEST_MISSING_ID });

      expect(result.status === "success" && result.result).toBeUndefined();
    });
  });

  describe("insert", () => {
    test("adds an amount to the employment", async () => {
      const amount = await insertAmount(pension);

      expect(amount).toMatchObject({
        organizationId: orgId,
        employmentId,
        contribution: IndividualContribution.OCCUPATIONAL_PENSION,
        payer: ContributionPayer.EMPLOYEE,
        amount: 25000n,
        currency: "CHF",
        endOn: null,
      });
    });

    test("adds an amount after the previous one of the same contribution and payer ended", async () => {
      await endAmount(await insertAmount(pension));

      await insertAmount(raise);

      expect(
        (await amountsOf()).map(({ startOn, endOn, amount }) => ({ startOn, endOn, amount })),
      ).toEqual([
        { startOn: new Date("2026-01-01"), endOn: new Date("2026-06-30"), amount: 25000n },
        { startOn: new Date("2026-07-01"), endOn: null, amount: 30000n },
      ]);
    });

    describe("errors", () => {
      let consoleErrorSpy: ReturnType<typeof spyOn>;

      beforeEach(() => {
        consoleErrorSpy = spyOn(console, "error").mockImplementation(() => {});
      });

      afterEach(() => {
        consoleErrorSpy.mockRestore();
      });

      test("returns an error for an amount overlapping another of the same contribution and payer", async () => {
        await insertAmount(pension);

        const result = await collection().insert({ values: raise });

        expect(result.status).toBe("error");
      });
    });
  });

  describe("update", () => {
    test("changes the amount", async () => {
      const { id, version } = await insertAmount(pension);

      const result = await store().update({ pKey: id, values: { version, amount: 27000n } });

      expect(result.status === "success" && result.result.amount).toBe(27000n);
    });
  });

  describe("delete", () => {
    test("deletes the amount", async () => {
      const { id } = await insertAmount(pension);

      const result = await store().delete({ pKey: id });

      expect(result.status === "success" && result.result?.id).toBe(id);
      expect(await amountsOf()).toHaveLength(0);
    });

    test("returns undefined when nothing matches", async () => {
      const result = await store().delete({ pKey: TEST_MISSING_ID });

      expect(result.status === "success" && result.result).toBeUndefined();
    });
  });
});
