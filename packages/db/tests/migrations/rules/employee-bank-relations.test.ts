import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { envDbUrl } from "@usenullish/nullish-env";
import {
  causeMessage,
  createEmployee,
  createOrganization,
  employeeBankRelations,
  employees,
  resetDb,
  seedUsers,
} from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const IBAN = "CH9300762011623852957";

describe("payroll.bank_relations", () => {
  let organizationId: string;
  let employeeId: string;

  const insertBankRelation = (values: Partial<typeof employeeBankRelations.$inferInsert> = {}) =>
    db
      .insert(employeeBankRelations)
      .values({ organizationId, employeeId, name: "UBS", iban: IBAN, ...values })
      .returning();

  const errorOf = (values: Partial<typeof employeeBankRelations.$inferInsert> = {}) =>
    insertBankRelation(values).catch((e: unknown) => e);

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  beforeEach(async () => {
    organizationId = await createOrganization(db);
    employeeId = await createEmployee(db, organizationId);
  });

  test("accepts a bank relation in the employee's own name", async () => {
    const [row] = await insertBankRelation();

    expect(row?.iban).toBe(IBAN);
    expect(row?.accountHolder).toBeNull();
  });

  test("accepts an account holder other than the employee", async () => {
    const [row] = await insertBankRelation({ accountHolder: "Anne and Hans Muster" });

    expect(row?.accountHolder).toBe("Anne and Hans Muster");
  });

  describe("bank_relations_iban_format", () => {
    test("rejects an IBAN with spaces", async () => {
      expect(causeMessage(await errorOf({ iban: "CH93 0076 2011 6238 5295 7" }))).toContain(
        "bank_relations_iban_format",
      );
    });

    test("rejects a lowercase IBAN", async () => {
      expect(causeMessage(await errorOf({ iban: "ch9300762011623852957" }))).toContain(
        "bank_relations_iban_format",
      );
    });
  });

  test("rejects a blank account holder", async () => {
    expect(causeMessage(await errorOf({ accountHolder: "   " }))).toContain(
      "bank_relations_account_holder_not_blank",
    );
  });

  test("rejects a second bank relation for the same employee", async () => {
    await insertBankRelation();

    expect(causeMessage(await errorOf({ iban: "CH5604835012345678009" }))).toContain(
      "bank_relations_employee_uidx",
    );
  });

  test("deletes the bank relation with its employee", async () => {
    const [row] = await insertBankRelation();

    await db.delete(employees).where(eq(employees.id, employeeId));

    const rows = await db
      .select()
      .from(employeeBankRelations)
      .where(eq(employeeBankRelations.id, row?.id ?? ""));

    expect(rows).toEqual([]);
  });

  describe("check_bank_relations_organization", () => {
    test("rejects a bank relation with another organization than its employee", async () => {
      const otherOrganizationId = await createOrganization(db);

      expect(causeMessage(await errorOf({ organizationId: otherOrganizationId }))).toContain(
        "organization_id must match the parent payroll.employees",
      );
    });

    test("rejects moving a bank relation to an employee of another organization", async () => {
      const [row] = await insertBankRelation();
      const otherOrganizationId = await createOrganization(db);
      const otherEmployeeId = await createEmployee(db, otherOrganizationId);

      const error = await db
        .update(employeeBankRelations)
        .set({ employeeId: otherEmployeeId })
        .where(eq(employeeBankRelations.id, row?.id ?? ""))
        .catch((e: unknown) => e);

      expect(causeMessage(error)).toContain(
        "organization_id must match the parent payroll.employees",
      );
    });
  });
});
