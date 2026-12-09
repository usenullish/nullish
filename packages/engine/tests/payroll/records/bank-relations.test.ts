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
import { CivilStatus, DbSchema, LegalSex } from "@usenullish/nullish-schema/db";
import {
  DbCollectionEmployeeBankRelations,
  DbEmployeeBankRelations,
} from "../../../src/payroll/records/bank-relations";
import { eq } from "drizzle-orm";
import {
  createOrganization,
  resetDb,
  seedUsers,
  TEST_MISSING_ID,
  TEST_OTHER_USER_ID,
  TEST_USER_ID,
} from "../../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const employees = DbSchema.Payroll.Employees.EmployeesSchema;
const bankRelations = DbSchema.Payroll.BankRelations.EmployeeBankRelationsSchema;

const IBAN = "CH9300762011623852957";
const OTHER_IBAN = "CH5604835012345678009";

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

describe("payroll/records/bank-relations", () => {
  let orgId: string;
  let otherOrgId: string;

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);

    orgId = await createOrganization(db, TEST_USER_ID);
    otherOrgId = await createOrganization(db, TEST_OTHER_USER_ID);
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  const collection = ({
    employeeId,
    userId = TEST_USER_ID,
  }: {
    employeeId: string;
    userId?: string;
  }) => DbCollectionEmployeeBankRelations.create({ db, userId, foreignKeyId: employeeId });

  const store = (userId = TEST_USER_ID) => DbEmployeeBankRelations.create({ db, userId });

  const insert = async ({ employeeId, iban = IBAN }: { employeeId: string; iban?: string }) => {
    const result = await collection({ employeeId }).insert({
      values: { name: "Bank", iban },
    });

    if (result.status === "error") {
      throw result.err;
    }

    return result.result;
  };

  describe("insert", () => {
    test("stamps the employee and returns the account", async () => {
      const employeeId = await createEmployee(orgId);

      const account = await insert({ employeeId });

      expect(account.iban).toBe(IBAN);
      expect(account.disabledAt).toBeNull();

      const [row] = await db.select().from(bankRelations).where(eq(bankRelations.id, account.id));

      expect(row?.employeeId).toBe(employeeId);
      expect(row?.organizationId).toBe(orgId);
    });

    describe("errors", () => {
      let consoleErrorSpy: ReturnType<typeof spyOn>;

      beforeEach(() => {
        consoleErrorSpy = spyOn(console, "error").mockImplementation(() => {});
      });

      afterEach(() => {
        consoleErrorSpy.mockRestore();
      });

      test("returns an error for a second active account", async () => {
        const employeeId = await createEmployee(orgId);
        await insert({ employeeId });

        const result = await collection({ employeeId }).insert({
          values: { name: "Bank", iban: OTHER_IBAN },
        });

        expect(result.status).toBe("error");
      });

      test("returns an error for an employee of another organization", async () => {
        const employeeId = await createEmployee(otherOrgId);

        const result = await collection({ employeeId }).insert({
          values: { name: "Bank", iban: IBAN },
        });

        expect(result.status).toBe("error");
        expect(
          await db.select().from(bankRelations).where(eq(bankRelations.employeeId, employeeId)),
        ).toEqual([]);
      });
    });
  });

  describe("list", () => {
    test("returns the accounts of the employee only", async () => {
      const employeeId = await createEmployee(orgId);
      const siblingId = await createEmployee(orgId);

      const account = await insert({ employeeId });
      await insert({ employeeId: siblingId });

      const result = await collection({ employeeId }).list({
        pagination: { limit: 100, offset: 0 },
        sort: { field: "createdAt", direction: "asc" },
      });

      if (result.status === "error") {
        throw result.err;
      }

      expect(result.result.data.map(({ id }) => id)).toEqual([account.id]);
    });

    describe("disabled accounts", () => {
      let employeeId: string;
      let disabledId: string;
      let activeId: string;

      beforeAll(async () => {
        employeeId = await createEmployee(orgId);

        const disabled = await insert({ employeeId });
        disabledId = disabled.id;

        await store().update({
          pKey: disabled.id,
          values: { version: disabled.version, disabledAt: new Date() },
        });

        activeId = (await insert({ employeeId, iban: OTHER_IBAN })).id;
      });

      const list = async (filters?: { includeDisabled: boolean }) => {
        const result = await collection({ employeeId }).list({
          pagination: { limit: 100, offset: 0 },
          sort: { field: "createdAt", direction: "asc" },
          filters,
        });

        if (result.status === "error") {
          throw result.err;
        }

        return result.result.data.map(({ id }) => id);
      };

      test("returns only the active account by default", async () => {
        expect(await list()).toEqual([activeId]);
      });

      test("returns only the active account when disabled are not included", async () => {
        expect(await list({ includeDisabled: false })).toEqual([activeId]);
      });

      test("returns all the accounts when disabled are included", async () => {
        expect(await list({ includeDisabled: true })).toEqual([disabledId, activeId]);
      });
    });
  });

  describe("find", () => {
    test("returns the account", async () => {
      const account = await insert({ employeeId: await createEmployee(orgId) });

      const result = await store().find({ pKey: account.id });

      expect(result.status === "success" && result.result?.id).toBe(account.id);
    });

    test("returns undefined to a user outside the organization", async () => {
      const account = await insert({ employeeId: await createEmployee(orgId) });

      const result = await store(TEST_OTHER_USER_ID).find({ pKey: account.id });

      expect(result.status === "success" && result.result).toBeUndefined();
    });

    test("returns undefined when nothing matches", async () => {
      const result = await store().find({ pKey: TEST_MISSING_ID });

      expect(result.status === "success" && result.result).toBeUndefined();
    });
  });

  describe("update", () => {
    test("disables the account and bumps the version", async () => {
      const account = await insert({ employeeId: await createEmployee(orgId) });
      const disabledAt = new Date("2026-12-01T10:00:00Z");

      const result = await store().update({
        pKey: account.id,
        values: { version: account.version, disabledAt },
      });

      if (result.status === "error") {
        throw result.err;
      }

      expect(result.result.disabledAt).toEqual(disabledAt);
      expect(result.result.version).toBe(account.version + 1);
    });

    test("lets a new account be added once the previous one is disabled", async () => {
      const employeeId = await createEmployee(orgId);
      const account = await insert({ employeeId });

      await store().update({
        pKey: account.id,
        values: { version: account.version, disabledAt: new Date() },
      });

      const next = await insert({ employeeId, iban: OTHER_IBAN });

      expect(next.iban).toBe(OTHER_IBAN);
    });

    describe("errors", () => {
      let consoleErrorSpy: ReturnType<typeof spyOn>;

      beforeEach(() => {
        consoleErrorSpy = spyOn(console, "error").mockImplementation(() => {});
      });

      afterEach(() => {
        consoleErrorSpy.mockRestore();
      });

      test("returns an error on a stale version", async () => {
        const account = await insert({ employeeId: await createEmployee(orgId) });

        const result = await store().update({
          pKey: account.id,
          values: { version: account.version + 1, name: "Renamed" },
        });

        expect(result.status).toBe("error");
      });

      test("returns an error to a user outside the organization", async () => {
        const account = await insert({ employeeId: await createEmployee(orgId) });

        const result = await store(TEST_OTHER_USER_ID).update({
          pKey: account.id,
          values: { version: account.version, name: "Renamed" },
        });

        expect(result.status).toBe("error");
      });
    });
  });

  describe("delete", () => {
    test("deletes the account and returns it", async () => {
      const account = await insert({ employeeId: await createEmployee(orgId) });

      const result = await store().delete({ pKey: account.id });

      expect(result.status === "success" && result.result?.id).toBe(account.id);
      expect(await db.select().from(bankRelations).where(eq(bankRelations.id, account.id))).toEqual(
        [],
      );
    });

    test("deletes nothing for a user outside the organization", async () => {
      const account = await insert({ employeeId: await createEmployee(orgId) });

      const result = await store(TEST_OTHER_USER_ID).delete({ pKey: account.id });

      expect(result.status === "success" && result.result).toBeUndefined();
      expect(
        await db.select().from(bankRelations).where(eq(bankRelations.id, account.id)),
      ).toHaveLength(1);
    });
  });
});
