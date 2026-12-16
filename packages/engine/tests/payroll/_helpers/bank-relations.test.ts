import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { assertNonNullish } from "@usenullish/nullish-common";
import { envDbUrl } from "@usenullish/nullish-env";
import { CivilStatus, DbSchema, LegalSex } from "@usenullish/nullish-schema/db";
import { listEmployeeBankRelationsByIbans } from "../../../src/payroll/_helpers/bank-relations";
import { createOrganization, resetDb, seedUsers, TEST_USER_ID } from "../../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const employees = DbSchema.Payroll.Employees.EmployeesSchema;
const employeeBankRelations = DbSchema.Payroll.BankRelations.EmployeeBankRelationsSchema;

const createBankRelation = async ({
  organizationId,
  iban,
}: {
  organizationId: string;
  iban: string;
}): Promise<string> => {
  const [employee] = await db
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
  assertNonNullish(employee);

  const [row] = await db
    .insert(employeeBankRelations)
    .values({ organizationId, employeeId: employee.id, name: "Salary", iban })
    .returning();
  assertNonNullish(row);
  return row.id;
};

describe("payroll/_helpers/bank-relations", () => {
  const list = (args: Omit<Parameters<typeof listEmployeeBankRelationsByIbans>[0], "tx">) =>
    db.transaction((tx) => listEmployeeBankRelationsByIbans({ tx, ...args }));

  let organizationId: string;
  let otherOrganizationId: string;
  let musterId: string;
  let kellerId: string;

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);

    organizationId = await createOrganization(db, TEST_USER_ID);
    otherOrganizationId = await createOrganization(db, TEST_USER_ID);

    musterId = await createBankRelation({ organizationId, iban: "CH9300762011623852957" });
    kellerId = await createBankRelation({ organizationId, iban: "CH5604835012345678009" });
    await createBankRelation({ organizationId, iban: "CH4431999123000889012" });
    await createBankRelation({
      organizationId: otherOrganizationId,
      iban: "CH9300762011623852957",
    });
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  describe("listEmployeeBankRelationsByIbans", () => {
    test("returns the bank relations of the given IBANs", async () => {
      const result = await list({
        organizationId,
        ibans: ["CH9300762011623852957", "CH5604835012345678009"],
      });

      expect(result.map(({ id }) => id).sort()).toEqual([musterId, kellerId].sort());
    });

    test("returns only the bank relations of the organization", async () => {
      const result = await list({ organizationId, ibans: ["CH9300762011623852957"] });

      expect(result.map(({ id }) => id)).toEqual([musterId]);
    });

    test("returns nothing for an unknown IBAN", async () => {
      expect(await list({ organizationId, ibans: ["CH3908704016075473007"] })).toEqual([]);
    });
  });
});
