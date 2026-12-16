import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { envDbUrl } from "@usenullish/nullish-env";
import { assertNonNullish } from "@usenullish/nullish-common";
import {
  causeMessage,
  createEmployee,
  createEmployment,
  createOrganization,
  employments,
  resetDb,
  salaryCertificateAttributes,
  salaryCertificates,
  seedUsers,
} from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("salary certificates", () => {
  let organizationId: string;
  let employeeId: string;
  let employmentId: string;

  const insertCertificate = (values: Partial<typeof salaryCertificates.$inferInsert>) =>
    db
      .insert(salaryCertificates)
      .values({ organizationId, employeeId, year: 2026, ...values })
      .returning();

  const errorOf = (values: Partial<typeof salaryCertificates.$inferInsert>) =>
    insertCertificate(values).catch((e: unknown) => e);

  const createLeftEmployee = async () => {
    const leftEmployeeId = await createEmployee(db, organizationId);
    await createEmployment(db, organizationId, leftEmployeeId, {
      startOn: new Date("2024-01-01"),
      endOn: new Date("2025-06-30"),
    });
    return leftEmployeeId;
  };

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
    employmentId = await createEmployment(db, organizationId, employeeId);
  });

  describe("salary_certificates_employee_year_uidx", () => {
    test("rejects a second certificate of the employee for the same year", async () => {
      await insertCertificate({});

      expect(causeMessage(await errorOf({}))).toContain("salary_certificates_employee_year_uidx");
    });

    test("accepts a certificate of the employee for another year", async () => {
      await insertCertificate({});

      const [row] = await insertCertificate({ year: 2027 });

      expect(row?.year).toBe(2027);
    });
  });

  describe("check_salary_certificates_organization", () => {
    test("rejects a certificate with another organization than its employee", async () => {
      const otherOrganizationId = await createOrganization(db);

      expect(causeMessage(await errorOf({ organizationId: otherOrganizationId }))).toContain(
        "organization_id must match the parent payroll.employees",
      );
    });
  });

  describe("check_salary_certificates_within_employment", () => {
    test("rejects a year before the entry", async () => {
      expect(causeMessage(await errorOf({ year: 2025 }))).toContain(
        "must be for a year of an employment of its employee",
      );
    });

    test("rejects a year after the exit", async () => {
      const leftEmployeeId = await createLeftEmployee();

      expect(causeMessage(await errorOf({ employeeId: leftEmployeeId, year: 2026 }))).toContain(
        "must be for a year of an employment of its employee",
      );
    });

    test("accepts the year of the exit", async () => {
      const leftEmployeeId = await createLeftEmployee();

      const [row] = await insertCertificate({ employeeId: leftEmployeeId, year: 2025 });

      expect(row?.year).toBe(2025);
    });

    test("accepts a year covered by another employment of the employee", async () => {
      await createEmployment(db, organizationId, employeeId, {
        startOn: new Date("2024-01-01"),
        endOn: new Date("2024-12-31"),
      });

      const [row] = await insertCertificate({ year: 2024 });

      expect(row?.year).toBe(2024);
    });
  });

  describe("check_employment_dates", () => {
    const endEmployment = (endOn: Date) =>
      db
        .update(employments)
        .set({ endOn })
        .where(eq(employments.id, employmentId))
        .returning()
        .catch((e: unknown) => e);

    test("rejects an exit before the year of a certificate", async () => {
      await insertCertificate({ year: 2027 });

      expect(causeMessage(await endEmployment(new Date("2026-12-31")))).toContain(
        "cannot leave out the year of a salary certificate",
      );
    });

    test("accepts an exit before the year of a certificate covered by another employment", async () => {
      await createEmployment(db, organizationId, employeeId, {
        startOn: new Date("2027-03-01"),
      });
      await insertCertificate({ year: 2027 });

      const rows = await endEmployment(new Date("2026-12-31"));

      expect(rows).toEqual([expect.objectContaining({ id: employmentId })]);
    });
  });

  describe("salary certificate attributes", () => {
    let salaryCertificateId: string;

    const insertAttributes = (values: Partial<typeof salaryCertificateAttributes.$inferInsert>) =>
      db
        .insert(salaryCertificateAttributes)
        .values({ organizationId, salaryCertificateId, ...values })
        .returning();

    const attributesErrorOf = (values: Partial<typeof salaryCertificateAttributes.$inferInsert>) =>
      insertAttributes(values).catch((e: unknown) => e);

    beforeEach(async () => {
      const [certificate] = await insertCertificate({});
      assertNonNullish(certificate);
      salaryCertificateId = certificate.id;
    });

    test("defaults to no field marked and no text", async () => {
      const [row] = await insertAttributes({});

      expect(row).toMatchObject({
        freeTransport: false,
        canteenMeals: false,
        standardExpenses: false,
        fringeBenefits: null,
        remarks: null,
      });
    });

    test("rejects second attributes for a certificate", async () => {
      await insertAttributes({});

      expect(causeMessage(await attributesErrorOf({}))).toContain(
        "salary_certificate_attributes_salary_certificate_uidx",
      );
    });

    test("rejects attributes with another organization than their certificate", async () => {
      const otherOrganizationId = await createOrganization(db);

      expect(
        causeMessage(await attributesErrorOf({ organizationId: otherOrganizationId })),
      ).toContain("organization_id must match the parent payroll.salary_certificates");
    });

    test("deletes the attributes with their certificate", async () => {
      await insertAttributes({});

      await db.delete(salaryCertificates).where(eq(salaryCertificates.id, salaryCertificateId));

      const rows = await db
        .select()
        .from(salaryCertificateAttributes)
        .where(eq(salaryCertificateAttributes.salaryCertificateId, salaryCertificateId));

      expect(rows).toEqual([]);
    });
  });
});
