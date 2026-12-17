import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { assertNonNullish, type Nullable } from "@usenullish/nullish-common";
import { envDbUrl } from "@usenullish/nullish-env";
import type { Records } from "@usenullish/nullish-schema/records";
import { CivilStatus, DbSchema, LegalSex } from "@usenullish/nullish-schema/db";
import { eq } from "drizzle-orm";
import { loadEmployeeSummaries } from "../../../src/payroll/_helpers/employee-summaries";
import {
  createOrganization,
  resetDb,
  seedUsers,
  TEST_USER_ID,
  workingScheduleIdOf,
  insertEmployment,
} from "../../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

type Employee = Records["Payroll"]["Employees"]["Select"];

const employees = DbSchema.Payroll.Employees.EmployeesSchema;
const certificates = DbSchema.Payroll.SalaryCertificates.SalaryCertificatesSchema;

const createEmployee = async ({ organizationId }: { organizationId: string }): Promise<string> => {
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

const createEmployment = async ({
  organizationId,
  employeeId,
  startOn,
  endOn = null,
}: {
  organizationId: string;
  employeeId: string;
  startOn: string;
  endOn?: Nullable<string>;
}) =>
  insertEmployment({
    db,
    organizationId,
    employeeId,
    startOn: new Date(startOn),
    endOn: endOn === null ? null : new Date(endOn),
    workingScheduleId: await workingScheduleIdOf(db, organizationId),
  });

const employee = async (id: string): Promise<Employee> => {
  const [row] = await db.select().from(employees).where(eq(employees.id, id));
  assertNonNullish(row);
  return row as Employee;
};

const load = (rows: [Employee, ...Employee[]]) =>
  db.transaction((tx) => loadEmployeeSummaries({ tx, employees: rows }));

describe("payroll/_helpers/employee-summaries", () => {
  let anneId: string;
  let loneId: string;

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);

    const organizationId = await createOrganization(db, TEST_USER_ID);

    anneId = await createEmployee({ organizationId });
    loneId = await createEmployee({ organizationId });

    await createEmployment({
      organizationId,
      employeeId: anneId,
      startOn: "2024-01-01",
      endOn: "2024-12-31",
    });
    await createEmployment({ organizationId, employeeId: anneId, startOn: "2026-03-01" });

    await db.insert(certificates).values([
      { organizationId, employeeId: anneId, year: 2024 },
      { organizationId, employeeId: anneId, year: 2026 },
    ]);
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  describe("loadEmployeeSummaries", () => {
    test("returns a summary per employee, in the given order", async () => {
      const summaries = await load([await employee(loneId), await employee(anneId)]);

      expect(summaries.map(({ employee: { id } }) => id)).toEqual([loneId, anneId]);
    });

    test("returns the employments of the employee, the latest first", async () => {
      const [summary] = await load([await employee(anneId)]);

      expect(summary?.employments.map(({ startOn }) => startOn)).toEqual([
        new Date("2026-03-01"),
        new Date("2024-01-01"),
      ]);
    });

    test("returns the certificates of the employee, the latest year first", async () => {
      const [summary] = await load([await employee(anneId)]);

      expect(summary?.certificates.map(({ year }) => year)).toEqual([2026, 2024]);
    });

    test("does not mix the certificates of several employees", async () => {
      const [lone, anne] = await load([await employee(loneId), await employee(anneId)]);

      expect(lone?.certificates).toEqual([]);
      expect(anne?.certificates).toHaveLength(2);
    });

    test("does not mix the employments of several employees", async () => {
      const [lone, anne] = await load([await employee(loneId), await employee(anneId)]);

      expect(lone?.employments).toEqual([]);
      expect(anne?.employments).toHaveLength(2);
    });

    test("returns the position covering today, of the current employment", async () => {
      const [summary] = await load([await employee(anneId)]);

      const [current] = summary?.employments ?? [];

      expect(summary?.position?.employmentId).toBe(current?.id);
    });

    test("returns no position without a current employment", async () => {
      const [summary] = await load([await employee(loneId)]);

      expect(summary?.position).toBeNull();
    });
  });
});
