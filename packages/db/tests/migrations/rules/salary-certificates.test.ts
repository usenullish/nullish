import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { envDbUrl } from "@usenullish/nullish-env";
import { assertNonNullish, type Nullable } from "@usenullish/nullish-common";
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
    const YEAR_ERROR = "must be for a year of an employment of its employee";

    const createEmployeeWithEmployment = async ({
      startOn,
      endOn,
    }: {
      startOn: Date;
      endOn?: Nullable<Date>;
    }) => {
      const otherEmployeeId = await createEmployee(db, organizationId);
      await createEmployment(db, organizationId, otherEmployeeId, { startOn, endOn });
      return otherEmployeeId;
    };

    describe("on insert", () => {
      test("accepts the year of the entry", async () => {
        const [row] = await insertCertificate({ year: 2026 });

        expect(row?.year).toBe(2026);
      });

      test("accepts a year after the entry of an employment without exit", async () => {
        const [row] = await insertCertificate({ year: 2030 });

        expect(row?.year).toBe(2030);
      });

      test("rejects a year before the entry", async () => {
        expect(causeMessage(await errorOf({ year: 2025 }))).toContain(YEAR_ERROR);
      });

      test("accepts the year of an entry on the 31st of December", async () => {
        const otherEmployeeId = await createEmployeeWithEmployment({
          startOn: new Date("2026-12-31"),
        });

        const [row] = await insertCertificate({ employeeId: otherEmployeeId, year: 2026 });

        expect(row?.year).toBe(2026);
      });

      test("rejects the year before an entry on the 1st of January", async () => {
        const otherEmployeeId = await createEmployeeWithEmployment({
          startOn: new Date("2027-01-01"),
        });

        expect(causeMessage(await errorOf({ employeeId: otherEmployeeId, year: 2026 }))).toContain(
          YEAR_ERROR,
        );
      });

      test("accepts the year of the exit", async () => {
        const leftEmployeeId = await createLeftEmployee();

        const [row] = await insertCertificate({ employeeId: leftEmployeeId, year: 2025 });

        expect(row?.year).toBe(2025);
      });

      test("accepts a year between the entry and the exit", async () => {
        const leftEmployeeId = await createLeftEmployee();

        const [row] = await insertCertificate({ employeeId: leftEmployeeId, year: 2024 });

        expect(row?.year).toBe(2024);
      });

      test("rejects a year after the exit", async () => {
        const leftEmployeeId = await createLeftEmployee();

        expect(causeMessage(await errorOf({ employeeId: leftEmployeeId, year: 2026 }))).toContain(
          YEAR_ERROR,
        );
      });

      test("accepts the year of an exit on the 1st of January", async () => {
        const otherEmployeeId = await createEmployeeWithEmployment({
          startOn: new Date("2025-03-01"),
          endOn: new Date("2026-01-01"),
        });

        const [row] = await insertCertificate({ employeeId: otherEmployeeId, year: 2026 });

        expect(row?.year).toBe(2026);
      });

      test("rejects the year after an exit on the 31st of December", async () => {
        const otherEmployeeId = await createEmployeeWithEmployment({
          startOn: new Date("2025-03-01"),
          endOn: new Date("2025-12-31"),
        });

        expect(causeMessage(await errorOf({ employeeId: otherEmployeeId, year: 2026 }))).toContain(
          YEAR_ERROR,
        );
      });

      test("accepts an employment within the year", async () => {
        const otherEmployeeId = await createEmployeeWithEmployment({
          startOn: new Date("2026-02-01"),
          endOn: new Date("2026-06-30"),
        });

        const [row] = await insertCertificate({ employeeId: otherEmployeeId, year: 2026 });

        expect(row?.year).toBe(2026);
      });

      test("accepts a year covered by another employment of the employee", async () => {
        await createEmployment(db, organizationId, employeeId, {
          startOn: new Date("2024-01-01"),
          endOn: new Date("2024-12-31"),
        });

        const [row] = await insertCertificate({ year: 2024 });

        expect(row?.year).toBe(2024);
      });

      test("rejects a year between two employments of the employee", async () => {
        const otherEmployeeId = await createEmployeeWithEmployment({
          startOn: new Date("2022-01-01"),
          endOn: new Date("2023-12-31"),
        });
        await createEmployment(db, organizationId, otherEmployeeId, {
          startOn: new Date("2025-01-01"),
        });

        expect(causeMessage(await errorOf({ employeeId: otherEmployeeId, year: 2024 }))).toContain(
          YEAR_ERROR,
        );
      });

      test("accepts a year with an exit and a re-entry", async () => {
        const otherEmployeeId = await createEmployeeWithEmployment({
          startOn: new Date("2026-01-01"),
          endOn: new Date("2026-03-31"),
        });
        await createEmployment(db, organizationId, otherEmployeeId, {
          startOn: new Date("2026-09-01"),
        });

        const [row] = await insertCertificate({ employeeId: otherEmployeeId, year: 2026 });

        expect(row?.year).toBe(2026);
      });

      test("rejects a year covered only by an employment of another employee", async () => {
        await createEmployeeWithEmployment({ startOn: new Date("2020-01-01") });

        expect(causeMessage(await errorOf({ year: 2020 }))).toContain(YEAR_ERROR);
      });

      test("rejects an employee without employment", async () => {
        const otherEmployeeId = await createEmployee(db, organizationId);

        expect(causeMessage(await errorOf({ employeeId: otherEmployeeId, year: 2026 }))).toContain(
          YEAR_ERROR,
        );
      });
    });

    describe("on update", () => {
      const updateCertificate = ({
        id,
        values,
      }: {
        id: string;
        values: Partial<typeof salaryCertificates.$inferInsert>;
      }) =>
        db
          .update(salaryCertificates)
          .set(values)
          .where(eq(salaryCertificates.id, id))
          .returning()
          .catch((e: unknown) => e);

      let salaryCertificateId: string;

      beforeEach(async () => {
        const [certificate] = await insertCertificate({ year: 2026 });
        assertNonNullish(certificate);
        salaryCertificateId = certificate.id;
      });

      test("accepts a year still covered", async () => {
        const rows = await updateCertificate({ id: salaryCertificateId, values: { year: 2027 } });

        expect(rows).toEqual([expect.objectContaining({ year: 2027 })]);
      });

      test("rejects a year no longer covered", async () => {
        expect(
          causeMessage(
            await updateCertificate({ id: salaryCertificateId, values: { year: 2025 } }),
          ),
        ).toContain(YEAR_ERROR);
      });

      test("rejects an employee without employment in the year", async () => {
        const leftEmployeeId = await createLeftEmployee();

        expect(
          causeMessage(
            await updateCertificate({
              id: salaryCertificateId,
              values: { employeeId: leftEmployeeId },
            }),
          ),
        ).toContain(YEAR_ERROR);
      });

      test("accepts an employee with an employment in the year", async () => {
        const otherEmployeeId = await createEmployeeWithEmployment({
          startOn: new Date("2026-05-01"),
        });

        const rows = await updateCertificate({
          id: salaryCertificateId,
          values: { employeeId: otherEmployeeId },
        });

        expect(rows).toEqual([expect.objectContaining({ employeeId: otherEmployeeId })]);
      });
    });
  });

  describe("check_employment_dates", () => {
    const CERTIFICATE_ERROR = "cannot leave out the year of a salary certificate";

    const updateEmployment = (values: Partial<typeof employments.$inferInsert>) =>
      db
        .update(employments)
        .set(values)
        .where(eq(employments.id, employmentId))
        .returning()
        .catch((e: unknown) => e);

    test("rejects an exit before the year of a certificate", async () => {
      await insertCertificate({ year: 2027 });

      expect(causeMessage(await updateEmployment({ endOn: new Date("2026-12-31") }))).toContain(
        CERTIFICATE_ERROR,
      );
    });

    test("accepts an exit on the 1st of January of the year of a certificate", async () => {
      await insertCertificate({ year: 2027 });

      const rows = await updateEmployment({ endOn: new Date("2027-01-01") });

      expect(rows).toEqual([expect.objectContaining({ id: employmentId })]);
    });

    test("accepts an exit after the year of a certificate", async () => {
      await insertCertificate({ year: 2026 });

      const rows = await updateEmployment({ endOn: new Date("2027-06-30") });

      expect(rows).toEqual([expect.objectContaining({ id: employmentId })]);
    });

    test("rejects an entry after the year of a certificate", async () => {
      await insertCertificate({ year: 2026 });

      expect(causeMessage(await updateEmployment({ startOn: new Date("2027-01-01") }))).toContain(
        CERTIFICATE_ERROR,
      );
    });

    test("accepts an entry on the 31st of December of the year of a certificate", async () => {
      await insertCertificate({ year: 2026 });

      const rows = await updateEmployment({ startOn: new Date("2026-12-31") });

      expect(rows).toEqual([expect.objectContaining({ id: employmentId })]);
    });

    test("accepts dates within the year of a certificate", async () => {
      await insertCertificate({ year: 2026 });

      const rows = await updateEmployment({
        startOn: new Date("2026-02-01"),
        endOn: new Date("2026-06-30"),
      });

      expect(rows).toEqual([expect.objectContaining({ id: employmentId })]);
    });

    test("accepts an exit before the year of a certificate covered by another employment", async () => {
      await createEmployment(db, organizationId, employeeId, {
        startOn: new Date("2027-03-01"),
      });
      await insertCertificate({ year: 2027 });

      const rows = await updateEmployment({ endOn: new Date("2026-12-31") });

      expect(rows).toEqual([expect.objectContaining({ id: employmentId })]);
    });

    test("accepts an employment change when the certificates of the employee stay covered", async () => {
      await insertCertificate({ year: 2026 });
      await insertCertificate({ year: 2028 });

      const rows = await updateEmployment({ endOn: new Date("2028-03-31") });

      expect(rows).toEqual([expect.objectContaining({ id: employmentId })]);
    });

    test("rejects when only one of several certificates is left out", async () => {
      await insertCertificate({ year: 2026 });
      await insertCertificate({ year: 2028 });

      expect(causeMessage(await updateEmployment({ endOn: new Date("2027-12-31") }))).toContain(
        CERTIFICATE_ERROR,
      );
    });

    test("ignores the certificates of another employee", async () => {
      const otherEmployeeId = await createEmployee(db, organizationId);
      await createEmployment(db, organizationId, otherEmployeeId, {
        startOn: new Date("2026-01-01"),
      });
      await insertCertificate({ employeeId: otherEmployeeId, year: 2028 });

      const rows = await updateEmployment({ endOn: new Date("2026-12-31") });

      expect(rows).toEqual([expect.objectContaining({ id: employmentId })]);
    });

    test("accepts dates changes without certificate", async () => {
      const rows = await updateEmployment({ endOn: new Date("2026-03-31") });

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
