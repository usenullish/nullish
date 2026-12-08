import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { envDbUrl } from "@usenullish/nullish-env";
import { PayslipStatus } from "@usenullish/nullish-schema/db";
import {
  causeMessage,
  createEmployee,
  createEmployment,
  createOrganization,
  createPayslip,
  employeeBankRelations,
  employees,
  payslips,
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
      .values({
        organizationId,
        employeeId,
        name: "UBS",
        iban: IBAN,
        ...values,
      })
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

  describe("bank_relations_employee_active_uidx", () => {
    test("rejects a second active account for the same employee", async () => {
      await insertBankRelation();

      expect(causeMessage(await errorOf({ iban: "CH5604835012345678009" }))).toContain(
        "bank_relations_employee_active_uidx",
      );
    });

    test("accepts a new account once the previous one is disabled", async () => {
      await insertBankRelation({ disabledAt: new Date() });

      const [row] = await insertBankRelation({ iban: "CH5604835012345678009" });

      expect(row?.iban).toBe("CH5604835012345678009");
    });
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

  describe("used by a payslip", () => {
    let employmentId: string;
    let payslipId: string;
    let bankRelationId: string;

    beforeEach(async () => {
      employmentId = await createEmployment(db, organizationId, employeeId);
      const [row] = await insertBankRelation();
      bankRelationId = row?.id ?? "";
      payslipId = await createPayslip(db, organizationId, employmentId);

      await db.update(payslips).set({ bankRelationId }).where(eq(payslips.id, payslipId));
    });

    const issue = () =>
      db.update(payslips).set({ status: PayslipStatus.ISSUED }).where(eq(payslips.id, payslipId));

    const updateBankRelation = (values: Partial<typeof employeeBankRelations.$inferInsert>) =>
      db
        .update(employeeBankRelations)
        .set(values)
        .where(eq(employeeBankRelations.id, bankRelationId))
        .catch((e: unknown) => e);

    test("rejects an account of another employee", async () => {
      const otherEmployeeId = await createEmployee(db, organizationId);
      const [other] = await db
        .insert(employeeBankRelations)
        .values({
          organizationId,
          employeeId: otherEmployeeId,
          name: "PostFinance",
          iban: "CH5604835012345678009",
        })
        .returning();

      const error = await db
        .update(payslips)
        .set({ bankRelationId: other?.id })
        .where(eq(payslips.id, payslipId))
        .catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("bank_relation_id must be an account of the employee");
    });

    test("rejects deleting the account", async () => {
      const error = await db
        .delete(employeeBankRelations)
        .where(eq(employeeBankRelations.id, bankRelationId))
        .catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("foreign key");
    });

    test("accepts changing the IBAN while the payslip is a draft", async () => {
      expect(await updateBankRelation({ iban: "CH5604835012345678009" })).not.toBeInstanceOf(Error);
    });

    test.each([
      { iban: "CH5604835012345678009" },
      { name: "PostFinance" },
      { accountHolder: "Anne and Hans Muster" },
    ])("rejects changing %p once the payslip is issued", async (values) => {
      await issue();

      expect(causeMessage(await updateBankRelation(values))).toContain(
        "is used by an issued payslip and cannot be modified",
      );
    });

    test("accepts disabling the account once the payslip is issued", async () => {
      await issue();

      expect(await updateBankRelation({ disabledAt: new Date() })).not.toBeInstanceOf(Error);
    });

    test("rejects changing the account of an issued payslip", async () => {
      await issue();

      const error = await db
        .update(payslips)
        .set({ bankRelationId: null })
        .where(eq(payslips.id, payslipId))
        .catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("cannot be modified");
    });
  });
});
