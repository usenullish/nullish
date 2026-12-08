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
import { assertNonNullish, type Nullable } from "@usenullish/nullish-common";
import { envDbUrl } from "@usenullish/nullish-env";
import { CivilStatus, DbSchema, LegalSex } from "@usenullish/nullish-schema/db";
import { DbCollectionEmployees, DbEmployees } from "../../../src/payroll/records/employees";
import type { Records } from "@usenullish/nullish-schema/records";
import { eq } from "drizzle-orm";
import {
  createOrganization,
  resetDb,
  seedUsers,
  TEST_OTHER_USER_ID,
  TEST_USER_ID,
} from "../../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const employees = DbSchema.Payroll.Employees.EmployeesSchema;

const createEmployee = async ({
  organizationId,
  lastName,
  firstName,
  socialInsuranceNumber = null,
}: {
  organizationId: string;
  lastName: string;
  firstName: string;
  socialInsuranceNumber?: Nullable<string>;
}): Promise<string> => {
  const [row] = await db
    .insert(employees)
    .values({
      organizationId,
      lastName,
      firstName,
      socialInsuranceNumber,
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

describe("payroll/records/employees", () => {
  let orgId: string;
  let siblingOrgId: string;
  let otherOrgId: string;
  let anneId: string;
  let peterId: string;

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);

    orgId = await createOrganization(db, TEST_USER_ID);
    siblingOrgId = await createOrganization(db, TEST_USER_ID);
    otherOrgId = await createOrganization(db, TEST_OTHER_USER_ID);

    anneId = await createEmployee({
      organizationId: orgId,
      lastName: "Muster",
      firstName: "Anne",
      socialInsuranceNumber: "756.1234.5678.97",
    });
    peterId = await createEmployee({
      organizationId: orgId,
      lastName: "Keller",
      firstName: "Peter",
    });
    await createEmployee({
      organizationId: siblingOrgId,
      lastName: "Muster",
      firstName: "Sibling",
    });
    await createEmployee({ organizationId: otherOrgId, lastName: "Muster", firstName: "Other" });
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  const list = ({
    userId = TEST_USER_ID,
    field = "lastName",
    filters,
  }: {
    userId?: string;
    field?: Parameters<DbCollectionEmployees["list"]>[0]["sort"]["field"];
    filters?: { search?: string };
  } = {}) =>
    DbCollectionEmployees.create({ db, userId, foreignKeyId: orgId }).list({
      pagination: { limit: 100, offset: 0 },
      sort: { field, direction: "asc" },
      filters,
    });

  const ids = async (result: ReturnType<typeof list>) => {
    const value = await result;

    if (value.status === "error") {
      throw value.err;
    }

    return value.result.data.map(({ id }) => id);
  };

  describe("list", () => {
    test("returns only the employees of the organization, sorted", async () => {
      expect(await ids(list())).toEqual([peterId, anneId]);
    });

    test("numbers the employees of the organization", async () => {
      const result = await list({ field: "number" });

      if (result.status === "error") {
        throw result.err;
      }

      expect(result.result.data.map(({ number }) => number)).toEqual([1, 2]);
    });

    test("returns nothing to a user outside the organization", async () => {
      expect(await ids(list({ userId: TEST_OTHER_USER_ID }))).toEqual([]);
    });

    test("searches the last name, case insensitive", async () => {
      expect(await ids(list({ filters: { search: "muster" } }))).toEqual([anneId]);
    });

    test("searches the first name", async () => {
      expect(await ids(list({ filters: { search: "Pet" } }))).toEqual([peterId]);
    });

    test("searches the social insurance number", async () => {
      expect(await ids(list({ filters: { search: "5678" } }))).toEqual([anneId]);
    });
  });

  describe("find", () => {
    test("returns the employee", async () => {
      const result = await DbEmployees.create({ db, userId: TEST_USER_ID }).find({ pKey: anneId });

      if (result.status === "error") {
        throw result.err;
      }

      expect(result.result?.id).toBe(anneId);
    });

    test("returns nothing to a user outside the organization", async () => {
      const result = await DbEmployees.create({ db, userId: TEST_OTHER_USER_ID }).find({
        pKey: anneId,
      });

      if (result.status === "error") {
        throw result.err;
      }

      expect(result.result).toBeUndefined();
    });
  });

  describe("insert", () => {
    let insertOrgId: string;

    beforeAll(async () => {
      insertOrgId = await createOrganization(db, TEST_USER_ID);
    });

    const values = (
      overrides: Partial<Records["Payroll"]["Employees"]["Insert"]> = {},
    ): Records["Payroll"]["Employees"]["Insert"] => ({
      lastName: "Weber",
      firstName: "Lea",
      legalSex: LegalSex.FEMALE,
      bornOn: new Date("1992-04-12"),
      nationality: "CH",
      civilStatus: CivilStatus.SINGLE,
      postalCode: "8005",
      city: "Zürich",
      country: "CH",
      ...overrides,
    });

    const insert = ({
      userId = TEST_USER_ID,
      insertValues,
    }: {
      userId?: string;
      insertValues: Records["Payroll"]["Employees"]["Insert"];
    }) =>
      DbCollectionEmployees.create({ db, userId, foreignKeyId: insertOrgId }).insert({
        values: insertValues,
      });

    test("creates the employee in the organization with a number", async () => {
      const result = await insert({ insertValues: values() });

      if (result.status === "error") {
        throw result.err;
      }

      expect(result.result.organizationId).toBe(insertOrgId);
      expect(result.result.number).toBe(1);
      expect(result.result.civilStatusOn).toBeNull();
    });

    test("creates a married employee with the date of the civil status", async () => {
      const result = await insert({
        insertValues: values({
          lastName: "Brunner",
          civilStatus: CivilStatus.MARRIED,
          civilStatusOn: new Date("2020-05-16"),
          withholdingTaxCode: "C1N",
        }),
      });

      if (result.status === "error") {
        throw result.err;
      }

      expect(result.result.civilStatusOn).toEqual(new Date("2020-05-16"));
      expect(result.result.withholdingTaxCode).toBe("C1N");
    });

    describe("errors", () => {
      let consoleErrorSpy: ReturnType<typeof spyOn>;

      beforeEach(() => {
        consoleErrorSpy = spyOn(console, "error").mockImplementation(() => {});
      });

      afterEach(() => {
        consoleErrorSpy.mockRestore();
      });

      test("returns an error for a married employee without a date", async () => {
        const result = await insert({
          insertValues: values({ lastName: "Frei", civilStatus: CivilStatus.MARRIED }),
        });

        expect(result.status).toBe("error");
        expect(await db.select().from(employees).where(eq(employees.lastName, "Frei"))).toEqual([]);
      });

      test("returns an error to a user outside the organization", async () => {
        const result = await insert({
          userId: TEST_OTHER_USER_ID,
          insertValues: values({ lastName: "Huber" }),
        });

        expect(result.status).toBe("error");
        expect(await db.select().from(employees).where(eq(employees.lastName, "Huber"))).toEqual(
          [],
        );
      });
    });
  });

  describe("update and delete", () => {
    let writeOrgId: string;

    beforeAll(async () => {
      writeOrgId = await createOrganization(db, TEST_USER_ID);
    });

    const store = (userId = TEST_USER_ID) => DbEmployees.create({ db, userId });

    const createEmployee = async (lastName: string) => {
      const result = await DbCollectionEmployees.create({
        db,
        userId: TEST_USER_ID,
        foreignKeyId: writeOrgId,
      }).insert({
        values: {
          lastName,
          firstName: "Lea",
          legalSex: LegalSex.FEMALE,
          bornOn: new Date("1992-04-12"),
          nationality: "CH",
          civilStatus: CivilStatus.SINGLE,
          postalCode: "8005",
          city: "Zürich",
          country: "CH",
        },
      });

      if (result.status === "error") {
        throw result.err;
      }

      return result.result;
    };

    describe("update", () => {
      test("applies the change and bumps the version", async () => {
        const created = await createEmployee("Before");

        const result = await store().update({
          pKey: created.id,
          values: {
            version: created.version,
            lastName: "After",
            civilStatus: CivilStatus.MARRIED,
            civilStatusOn: new Date("2024-06-01"),
          },
        });

        if (result.status === "error") {
          throw result.err;
        }

        expect(result.result.lastName).toBe("After");
        expect(result.result.civilStatusOn).toEqual(new Date("2024-06-01"));
        expect(result.result.version).toBe(created.version + 1);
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
          const created = await createEmployee("Stale");

          const result = await store().update({
            pKey: created.id,
            values: { version: created.version + 10, lastName: "Nope" },
          });

          expect(result.status).toBe("error");
        });

        test("returns an error for a married employee without a date", async () => {
          const created = await createEmployee("Undated");

          const result = await store().update({
            pKey: created.id,
            values: { version: created.version, civilStatus: CivilStatus.MARRIED },
          });

          expect(result.status).toBe("error");
        });

        test("returns an error to a user outside the organization", async () => {
          const created = await createEmployee("Guarded");

          const result = await store(TEST_OTHER_USER_ID).update({
            pKey: created.id,
            values: { version: created.version, lastName: "Intruder" },
          });

          expect(result.status).toBe("error");
        });
      });
    });

    describe("delete", () => {
      test("deletes the employee and returns it", async () => {
        const created = await createEmployee("Deleted");

        const result = await store().delete({ pKey: created.id });

        if (result.status === "error") {
          throw result.err;
        }

        expect(result.result?.id).toBe(created.id);
        expect(await store().find({ pKey: created.id })).toEqual({
          status: "success",
          result: undefined,
        });
      });

      test("deletes nothing for a user outside the organization", async () => {
        const created = await createEmployee("Kept");

        const result = await store(TEST_OTHER_USER_ID).delete({ pKey: created.id });

        expect(result).toEqual({ status: "success", result: undefined });

        const found = await store().find({ pKey: created.id });

        expect(found.status === "success" ? found.result?.id : undefined).toBe(created.id);
      });
    });
  });
});
