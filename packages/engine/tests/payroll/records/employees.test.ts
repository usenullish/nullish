import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { assertNonNullish, type Nullable } from "@usenullish/nullish-common";
import { envDbUrl } from "@usenullish/nullish-env";
import { CivilStatus, DbSchema, LegalSex } from "@usenullish/nullish-schema/db";
import { DbCollectionEmployees } from "../../../src/payroll/records/employees";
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
      civilStatusOn: new Date("1990-01-01"),
      postalCode: "3000",
      city: "Bern",
      country: "CH",
      subdivision: "CH-BE",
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
});
