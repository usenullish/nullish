import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { envDbUrl } from "@usenullish/nullish-env";
import { CivilStatus } from "@usenullish/nullish-schema/db";
import {
  createEmployee,
  createEmployeePayslip,
  createEmployment,
  createJournalEntry,
  createOrganization,
  createPayslipJournalEntry,
  createPeriod,
  employeeBankRelations,
  employees,
  employments,
  positionOf,
  resetDb,
  seedUsers,
} from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const logsOf = (recordId: string) =>
  db.execute<{
    table_schema: string;
    table_name: string;
    organization_id: string;
    operation: string;
    old_data: Record<string, unknown> | null;
  }>(
    sql`SELECT table_schema, table_name, organization_id, operation, old_data FROM audit.logs WHERE record_id = ${recordId} ORDER BY logged_at`,
  );

describe("audit.logs of payroll", () => {
  let organizationId: string;
  let employeeId: string;
  let employmentId: string;

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);

    organizationId = await createOrganization(db);
    employeeId = await createEmployee(db, organizationId);
    employmentId = await createEmployment(db, organizationId, employeeId);
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  describe("payroll.employees", () => {
    test("records the creation of an employee", async () => {
      const [log] = await logsOf(employeeId);

      expect(log?.table_schema).toBe("payroll");
      expect(log?.table_name).toBe("employees");
      expect(log?.organization_id).toBe(organizationId);
      expect(log?.operation).toBe("insert");
    });

    test("keeps the previous civil status when it changes", async () => {
      await db
        .update(employees)
        .set({ civilStatus: CivilStatus.MARRIED, civilStatusOn: new Date("2026-07-15") })
        .where(eq(employees.id, employeeId));

      const logs = await logsOf(employeeId);

      expect(logs.at(-1)?.operation).toBe("update");
      expect(logs.at(-1)?.old_data?.civil_status).toBe(CivilStatus.SINGLE);
    });
  });

  describe("payroll.bank_relations", () => {
    test("records the creation of a bank relation", async () => {
      const [row] = await db
        .insert(employeeBankRelations)
        .values({
          organizationId,
          employeeId,
          name: "UBS",
          iban: "CH9300762011623852957",
        })
        .returning();

      const [log] = await logsOf(row?.id ?? "");

      expect(log?.table_schema).toBe("payroll");
      expect(log?.table_name).toBe("bank_relations");
      expect(log?.organization_id).toBe(organizationId);
      expect(log?.operation).toBe("insert");
    });
  });

  describe("payroll.positions", () => {
    test("records the creation of a position", async () => {
      const { id } = await positionOf(db, employmentId);

      const [log] = await logsOf(id);

      expect(log?.table_name).toBe("positions");
      expect(log?.organization_id).toBe(organizationId);
      expect(log?.operation).toBe("insert");
    });
  });

  describe("payroll.payslip_journal_entries", () => {
    test("records the creation of a link between a payslip and a journal entry", async () => {
      await createPeriod(db, organizationId, { startOn: new Date("2026-01-01") });
      const journalEntryId = await createJournalEntry(db, organizationId, new Date("2026-01-31"));
      const payslipId = await createEmployeePayslip(db, organizationId);

      const [log] = await logsOf(await createPayslipJournalEntry(db, payslipId, journalEntryId));

      expect(log?.table_schema).toBe("payroll");
      expect(log?.table_name).toBe("payslip_journal_entries");
      expect(log?.organization_id).toBe(organizationId);
      expect(log?.operation).toBe("insert");
    });
  });

  describe("payroll.employments", () => {
    test("records the creation of an employment", async () => {
      const [log] = await logsOf(employmentId);

      expect(log?.table_name).toBe("employments");
      expect(log?.organization_id).toBe(organizationId);
      expect(log?.operation).toBe("insert");
    });

    test("records the end of an employment", async () => {
      await db
        .update(employments)
        .set({ endOn: new Date("2026-12-31") })
        .where(eq(employments.id, employmentId));

      const logs = await logsOf(employmentId);

      expect(logs.at(-1)?.operation).toBe("update");
    });

    test("records the deletion of the employments with their employee", async () => {
      await db.delete(employees).where(eq(employees.id, employeeId));

      const employmentLogs = await logsOf(employmentId);
      const employeeLogs = await logsOf(employeeId);

      expect(employmentLogs.at(-1)?.operation).toBe("delete");
      expect(employeeLogs.at(-1)?.operation).toBe("delete");
    });
  });
});
