import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { envDbUrl } from "@usenullish/nullish-env";
import { assertNonNullish } from "@usenullish/nullish-common";
import {
  PayslipStatus,
  SalaryCertificateBox,
  SalaryCertificateMarker,
  SalaryCertificateStatus,
  SystemWageTypePurpose,
  WageTypeKind,
} from "@usenullish/nullish-schema/db";
import {
  causeMessage,
  createBatch,
  createEmployee,
  createEmployment,
  createOrganization,
  createPayslip,
  employees,
  employments,
  organizations,
  payslipLines,
  payslips,
  resetDb,
  salaryCertificateAttributes,
  salaryCertificates,
  seedUsers,
  systemWageTypes,
  wageTypeByCode,
  wageTypes,
} from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("salary certificates", () => {
  let organizationId: string;
  let employeeId: string;
  let employmentId: string;

  const issuePayslip = async ({
    startOn,
    endOn,
    payslipEmploymentId = employmentId,
  }: {
    startOn: Date;
    endOn: Date;
    payslipEmploymentId?: string;
  }) => {
    const payslipId = await createPayslip(db, organizationId, payslipEmploymentId, {
      startOn,
      endOn,
    });
    await db
      .update(payslips)
      .set({ status: PayslipStatus.ISSUED })
      .where(eq(payslips.id, payslipId));
    return payslipId;
  };

  const issueJanuary = () =>
    issuePayslip({ startOn: new Date("2026-01-01"), endOn: new Date("2026-01-31") });

  const issueDecember = () =>
    issuePayslip({ startOn: new Date("2026-12-01"), endOn: new Date("2026-12-31") });

  const certificatesOf = (certificateEmployeeId: string = employeeId) =>
    db
      .select()
      .from(salaryCertificates)
      .where(eq(salaryCertificates.employeeId, certificateEmployeeId))
      .orderBy(salaryCertificates.year);

  const certificateOf = async (year = 2026) => {
    const [row] = await db
      .select()
      .from(salaryCertificates)
      .where(and(eq(salaryCertificates.employeeId, employeeId), eq(salaryCertificates.year, year)));
    assertNonNullish(row);
    return row;
  };

  const attributesOf = async (salaryCertificateId: string) => {
    const [row] = await db
      .select()
      .from(salaryCertificateAttributes)
      .where(eq(salaryCertificateAttributes.salaryCertificateId, salaryCertificateId));
    assertNonNullish(row);
    return row;
  };

  const setSocialInsuranceNumber = () =>
    db
      .update(employees)
      .set({ socialInsuranceNumber: "756.1234.5678.97" })
      .where(eq(employees.id, employeeId));

  const issueCertificate = (id: string) =>
    db
      .update(salaryCertificates)
      .set({ status: SalaryCertificateStatus.ISSUED })
      .where(eq(salaryCertificates.id, id))
      .returning()
      .catch((e: unknown) => e);

  const issueCertificateOf = async (year = 2026) =>
    issueCertificate((await certificateOf(year)).id);

  const insertCertificate = (values: Partial<typeof salaryCertificates.$inferInsert>) =>
    db
      .insert(salaryCertificates)
      .values({ organizationId, employeeId, year: 2026, ...values })
      .returning();

  const errorOf = (values: Partial<typeof salaryCertificates.$inferInsert>) =>
    insertCertificate(values).catch((e: unknown) => e);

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

  describe("check_new_salary_certificate_is_draft", () => {
    test("creates a certificate as a draft", async () => {
      const [row] = await insertCertificate({});

      expect(row?.status).toBe(SalaryCertificateStatus.DRAFT);
    });

    test("rejects a certificate created as issued", async () => {
      expect(causeMessage(await errorOf({ status: SalaryCertificateStatus.ISSUED }))).toContain(
        "New salary certificates must be created with status draft",
      );
    });
  });

  describe("create_salary_certificate", () => {
    test("creates a draft certificate when the first payslip of the year is issued", async () => {
      await issueJanuary();

      expect(await certificatesOf()).toEqual([
        expect.objectContaining({ year: 2026, status: SalaryCertificateStatus.DRAFT }),
      ]);
    });

    test("creates the attributes with nothing marked and no text", async () => {
      await issueJanuary();

      expect(await attributesOf((await certificateOf()).id)).toMatchObject({
        markers: [],
        otherBenefits: null,
        remarks: null,
      });
    });

    test("does not create a certificate for a draft payslip", async () => {
      await createPayslip(db, organizationId, employmentId);

      expect(await certificatesOf()).toEqual([]);
    });

    test("creates one certificate for several payslips of the year", async () => {
      await issueJanuary();
      await issueDecember();

      expect(await certificatesOf()).toHaveLength(1);
    });

    test("creates one certificate per year", async () => {
      await issueDecember();
      await issuePayslip({ startOn: new Date("2027-01-01"), endOn: new Date("2027-01-31") });

      expect((await certificatesOf()).map(({ year }) => year)).toEqual([2026, 2027]);
    });

    test("creates one certificate for two employments of the employee in the year", async () => {
      const otherEmployeeId = await createEmployee(db, organizationId);
      const firstEmploymentId = await createEmployment(db, organizationId, otherEmployeeId, {
        startOn: new Date("2026-01-01"),
        endOn: new Date("2026-03-31"),
      });
      const secondEmploymentId = await createEmployment(db, organizationId, otherEmployeeId, {
        startOn: new Date("2026-09-01"),
      });

      await issuePayslip({
        startOn: new Date("2026-03-01"),
        endOn: new Date("2026-03-31"),
        payslipEmploymentId: firstEmploymentId,
      });
      await issuePayslip({
        startOn: new Date("2026-09-01"),
        endOn: new Date("2026-09-30"),
        payslipEmploymentId: secondEmploymentId,
      });

      expect(await certificatesOf(otherEmployeeId)).toHaveLength(1);
    });

    test("creates a certificate for a payslip after the exit", async () => {
      const leftEmployeeId = await createEmployee(db, organizationId);
      const leftEmploymentId = await createEmployment(db, organizationId, leftEmployeeId, {
        startOn: new Date("2025-01-01"),
        endOn: new Date("2025-12-31"),
      });

      await issuePayslip({
        startOn: new Date("2026-03-01"),
        endOn: new Date("2026-03-31"),
        payslipEmploymentId: leftEmploymentId,
      });

      expect(await certificatesOf(leftEmployeeId)).toEqual([
        expect.objectContaining({ year: 2026 }),
      ]);
    });

    test("takes over the markers of the previous year", async () => {
      await issueDecember();
      const previous = await certificateOf(2026);
      await db
        .update(salaryCertificateAttributes)
        .set({
          markers: [
            SalaryCertificateMarker.FREE_TRANSPORT,
            SalaryCertificateMarker.CANTEEN_MEALS,
            SalaryCertificateMarker.STANDARD_EXPENSES,
          ],
          otherBenefits: "Staff discount",
          remarks: "Part-time",
        })
        .where(eq(salaryCertificateAttributes.salaryCertificateId, previous.id));

      await issuePayslip({ startOn: new Date("2027-01-01"), endOn: new Date("2027-01-31") });

      expect(await attributesOf((await certificateOf(2027)).id)).toMatchObject({
        markers: [
          SalaryCertificateMarker.FREE_TRANSPORT,
          SalaryCertificateMarker.CANTEEN_MEALS,
          SalaryCertificateMarker.STANDARD_EXPENSES,
        ],
        otherBenefits: null,
        remarks: null,
      });
    });

    test("does not take over the attributes of an older year", async () => {
      const otherEmployeeId = await createEmployee(db, organizationId);
      const otherEmploymentId = await createEmployment(db, organizationId, otherEmployeeId, {
        startOn: new Date("2024-01-01"),
      });
      await issuePayslip({
        startOn: new Date("2024-12-01"),
        endOn: new Date("2024-12-31"),
        payslipEmploymentId: otherEmploymentId,
      });
      const [older] = await certificatesOf(otherEmployeeId);
      assertNonNullish(older);
      await db
        .update(salaryCertificateAttributes)
        .set({
          markers: [
            SalaryCertificateMarker.FREE_TRANSPORT,
            SalaryCertificateMarker.CANTEEN_MEALS,
            SalaryCertificateMarker.STANDARD_EXPENSES,
          ],
        })
        .where(eq(salaryCertificateAttributes.salaryCertificateId, older.id));

      await issuePayslip({
        startOn: new Date("2026-01-01"),
        endOn: new Date("2026-01-31"),
        payslipEmploymentId: otherEmploymentId,
      });
      const certificate = (await certificatesOf(otherEmployeeId)).find(({ year }) => year === 2026);
      assertNonNullish(certificate);

      expect(await attributesOf(certificate.id)).toMatchObject({ markers: [] });
    });

    test("keeps the attributes of the draft when another payslip of the year is issued", async () => {
      await issueJanuary();
      const { id } = await certificateOf();
      await db
        .update(salaryCertificateAttributes)
        .set({ markers: [SalaryCertificateMarker.FREE_TRANSPORT] })
        .where(eq(salaryCertificateAttributes.salaryCertificateId, id));

      await issueDecember();

      expect((await attributesOf(id)).markers).toEqual([SalaryCertificateMarker.FREE_TRANSPORT]);
    });
  });

  describe("check_salary_certificate_status", () => {
    beforeEach(async () => {
      await setSocialInsuranceNumber();
    });

    test("issues a certificate once the employee is paid up to December", async () => {
      await issueJanuary();
      await issueDecember();

      expect(await issueCertificateOf()).toEqual([
        expect.objectContaining({ status: SalaryCertificateStatus.ISSUED }),
      ]);
    });

    test("rejects an employee without social insurance number", async () => {
      await db
        .update(employees)
        .set({ socialInsuranceNumber: null })
        .where(eq(employees.id, employeeId));
      await issueDecember();

      expect(causeMessage(await issueCertificateOf())).toContain(
        "cannot be issued without the social insurance number of its employee",
      );
    });

    test("rejects a draft payslip of the employee in the year", async () => {
      await issueDecember();
      await createPayslip(db, organizationId, employmentId, {
        startOn: new Date("2026-11-01"),
        endOn: new Date("2026-11-30"),
      });

      expect(causeMessage(await issueCertificateOf())).toContain(
        "cannot be issued while its employee has draft payslips in the year",
      );
    });

    test("ignores a draft payslip of the employee in another year", async () => {
      await issueDecember();
      await createPayslip(db, organizationId, employmentId, {
        startOn: new Date("2027-01-01"),
        endOn: new Date("2027-01-31"),
      });

      expect(await issueCertificateOf()).toEqual([
        expect.objectContaining({ status: SalaryCertificateStatus.ISSUED }),
      ]);
    });

    test("rejects an employee not paid up to December", async () => {
      await issueJanuary();

      expect(causeMessage(await issueCertificateOf())).toContain(
        "cannot be issued before its employee is paid up to the end of the year or their exit (2026-12-31)",
      );
    });

    test("issues a certificate once a paid payslip covers December", async () => {
      const payslipId = await issueDecember();
      await db
        .update(payslips)
        .set({ status: PayslipStatus.PAID })
        .where(eq(payslips.id, payslipId));

      expect(await issueCertificateOf()).toEqual([
        expect.objectContaining({ status: SalaryCertificateStatus.ISSUED }),
      ]);
    });

    test("ignores the payslips of another employee covering December", async () => {
      const otherEmployeeId = await createEmployee(db, organizationId);
      const otherEmploymentId = await createEmployment(db, organizationId, otherEmployeeId);
      await issuePayslip({
        startOn: new Date("2026-12-01"),
        endOn: new Date("2026-12-31"),
        payslipEmploymentId: otherEmploymentId,
      });
      await issueJanuary();

      expect(causeMessage(await issueCertificateOf())).toContain(
        "cannot be issued before its employee is paid up to the end of the year or their exit (2026-12-31)",
      );
    });

    test("ignores the draft payslips of another employee in the year", async () => {
      const otherEmployeeId = await createEmployee(db, organizationId);
      const otherEmploymentId = await createEmployment(db, organizationId, otherEmployeeId);
      await createPayslip(db, organizationId, otherEmploymentId, {
        startOn: new Date("2026-11-01"),
        endOn: new Date("2026-11-30"),
      });
      await issueDecember();

      expect(await issueCertificateOf()).toEqual([
        expect.objectContaining({ status: SalaryCertificateStatus.ISSUED }),
      ]);
    });

    describe("with an exit in the year", () => {
      let leftEmployeeId: string;
      let leftEmploymentId: string;

      const issueLeftCertificate = async () => {
        const [row] = await certificatesOf(leftEmployeeId);
        assertNonNullish(row);
        return issueCertificate(row.id);
      };

      beforeEach(async () => {
        leftEmployeeId = await createEmployee(db, organizationId);
        await db
          .update(employees)
          .set({ socialInsuranceNumber: "756.9876.5432.10" })
          .where(eq(employees.id, leftEmployeeId));
        leftEmploymentId = await createEmployment(db, organizationId, leftEmployeeId, {
          startOn: new Date("2026-01-01"),
          endOn: new Date("2026-06-30"),
        });
      });

      test("issues a certificate once the employee is paid up to the exit", async () => {
        await issuePayslip({
          startOn: new Date("2026-06-01"),
          endOn: new Date("2026-06-30"),
          payslipEmploymentId: leftEmploymentId,
        });

        expect(await issueLeftCertificate()).toEqual([
          expect.objectContaining({ status: SalaryCertificateStatus.ISSUED }),
        ]);
      });

      test("rejects an employee not paid up to the exit", async () => {
        await issuePayslip({
          startOn: new Date("2026-05-01"),
          endOn: new Date("2026-05-31"),
          payslipEmploymentId: leftEmploymentId,
        });

        expect(causeMessage(await issueLeftCertificate())).toContain(
          "cannot be issued before its employee is paid up to the end of the year or their exit (2026-06-30)",
        );
      });

      test("rejects a re-entry not paid up to December", async () => {
        const reentryEmploymentId = await createEmployment(db, organizationId, leftEmployeeId, {
          startOn: new Date("2026-09-01"),
        });
        await issuePayslip({
          startOn: new Date("2026-06-01"),
          endOn: new Date("2026-06-30"),
          payslipEmploymentId: leftEmploymentId,
        });
        await issuePayslip({
          startOn: new Date("2026-09-01"),
          endOn: new Date("2026-09-30"),
          payslipEmploymentId: reentryEmploymentId,
        });

        expect(causeMessage(await issueLeftCertificate())).toContain(
          "cannot be issued before its employee is paid up to the end of the year or their exit (2026-12-31)",
        );
      });

      test("issues a certificate once a re-entry is paid up to December", async () => {
        const reentryEmploymentId = await createEmployment(db, organizationId, leftEmployeeId, {
          startOn: new Date("2026-09-01"),
        });
        await issuePayslip({
          startOn: new Date("2026-06-01"),
          endOn: new Date("2026-06-30"),
          payslipEmploymentId: leftEmploymentId,
        });
        await issuePayslip({
          startOn: new Date("2026-12-01"),
          endOn: new Date("2026-12-31"),
          payslipEmploymentId: reentryEmploymentId,
        });

        expect(await issueLeftCertificate()).toEqual([
          expect.objectContaining({ status: SalaryCertificateStatus.ISSUED }),
        ]);
      });

      test("issues the certificate of a year with a payslip after the exit only", async () => {
        await issuePayslip({
          startOn: new Date("2027-02-01"),
          endOn: new Date("2027-02-28"),
          payslipEmploymentId: leftEmploymentId,
        });
        const [row] = (await certificatesOf(leftEmployeeId)).filter(({ year }) => year === 2027);
        assertNonNullish(row);

        expect(await issueCertificate(row.id)).toEqual([
          expect.objectContaining({ status: SalaryCertificateStatus.ISSUED }),
        ]);
      });
    });

    test("rejects an issued certificate back to draft", async () => {
      await issueDecember();
      await issueCertificateOf();

      const error = await db
        .update(salaryCertificates)
        .set({ status: SalaryCertificateStatus.DRAFT })
        .where(eq(salaryCertificates.id, (await certificateOf()).id))
        .catch((e: unknown) => e);

      expect(causeMessage(error)).toContain(
        "Invalid salary certificate status transition: issued -> draft",
      );
    });
  });

  describe("check_salary_certificates_immutable", () => {
    test("rejects a change of year", async () => {
      await issueJanuary();

      const error = await db
        .update(salaryCertificates)
        .set({ year: 2027 })
        .where(eq(salaryCertificates.id, (await certificateOf()).id))
        .catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("cannot change");
    });

    test("rejects a change of employee", async () => {
      await issueJanuary();
      const otherEmployeeId = await createEmployee(db, organizationId);

      const error = await db
        .update(salaryCertificates)
        .set({ employeeId: otherEmployeeId })
        .where(eq(salaryCertificates.id, (await certificateOf()).id))
        .catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("cannot change");
    });
  });

  describe("check_salary_certificate_deletable", () => {
    const deleteCertificate = async (year = 2026) =>
      db
        .delete(salaryCertificates)
        .where(eq(salaryCertificates.id, (await certificateOf(year)).id))
        .returning()
        .catch((e: unknown) => e);

    const attributesRowsOf = (salaryCertificateId: string) =>
      db
        .select()
        .from(salaryCertificateAttributes)
        .where(eq(salaryCertificateAttributes.salaryCertificateId, salaryCertificateId));

    test("deletes a draft certificate without issued payslip with its attributes", async () => {
      const [certificate] = await insertCertificate({});
      assertNonNullish(certificate);
      await db
        .insert(salaryCertificateAttributes)
        .values({ organizationId, salaryCertificateId: certificate.id });

      await deleteCertificate();

      expect(await certificatesOf()).toEqual([]);
      expect(await attributesRowsOf(certificate.id)).toEqual([]);
    });

    test("deletes a draft certificate with only a draft payslip in the year", async () => {
      await insertCertificate({});
      await createPayslip(db, organizationId, employmentId);

      expect(await deleteCertificate()).toEqual([expect.objectContaining({ year: 2026 })]);
    });

    test("deletes a draft certificate with issued payslips in another year only", async () => {
      await issueDecember();
      await insertCertificate({ year: 2027 });

      expect(await deleteCertificate(2027)).toEqual([expect.objectContaining({ year: 2027 })]);
    });

    test("rejects the deletion of a draft certificate with an issued payslip in the year", async () => {
      await issueJanuary();

      expect(causeMessage(await deleteCertificate())).toContain(
        "cannot be deleted while its employee has issued payslips in the year",
      );
    });

    test("rejects the deletion of an issued certificate", async () => {
      await setSocialInsuranceNumber();
      await issueDecember();
      await issueCertificateOf();

      expect(causeMessage(await deleteCertificate())).toContain("is issued and cannot be deleted");
    });

    test("deletes the draft certificate and its attributes with their employee", async () => {
      const otherEmployeeId = await createEmployee(db, organizationId);
      const [certificate] = await insertCertificate({ employeeId: otherEmployeeId });
      assertNonNullish(certificate);
      await db
        .insert(salaryCertificateAttributes)
        .values({ organizationId, salaryCertificateId: certificate.id });

      await db.delete(employees).where(eq(employees.id, otherEmployeeId));

      expect(await certificatesOf(otherEmployeeId)).toEqual([]);
      expect(
        await db
          .select()
          .from(salaryCertificateAttributes)
          .where(eq(salaryCertificateAttributes.salaryCertificateId, certificate.id)),
      ).toEqual([]);
    });

    test("deletes an issued certificate and its attributes with their organization", async () => {
      await setSocialInsuranceNumber();
      await issueDecember();
      await issueCertificateOf();
      const { id } = await certificateOf();
      await db
        .update(organizations)
        .set({ deletedAt: new Date(Date.now() - 31 * 24 * 60 * 60 * 1000) })
        .where(eq(organizations.id, organizationId));

      await db.delete(organizations).where(eq(organizations.id, organizationId));

      expect(await certificatesOf()).toEqual([]);
      expect(
        await db
          .select()
          .from(salaryCertificateAttributes)
          .where(eq(salaryCertificateAttributes.salaryCertificateId, id)),
      ).toEqual([]);
    });
  });

  describe("check_salary_certificate_attributes_editable", () => {
    const updateAttributes = async () =>
      db
        .update(salaryCertificateAttributes)
        .set({ remarks: "Part-time" })
        .where(eq(salaryCertificateAttributes.salaryCertificateId, (await certificateOf()).id))
        .returning()
        .catch((e: unknown) => e);

    test("accepts a change of the attributes of a draft certificate", async () => {
      await issueJanuary();

      expect(await updateAttributes()).toEqual([expect.objectContaining({ remarks: "Part-time" })]);
    });

    describe("of an issued certificate", () => {
      beforeEach(async () => {
        await setSocialInsuranceNumber();
        await issueDecember();
        await issueCertificateOf();
      });

      test("rejects a change of the attributes", async () => {
        expect(causeMessage(await updateAttributes())).toContain("cannot change once it is issued");
      });

      test("rejects moving the attributes to a draft certificate", async () => {
        const [draft] = await insertCertificate({ year: 2027 });
        assertNonNullish(draft);

        const error = await db
          .update(salaryCertificateAttributes)
          .set({ salaryCertificateId: draft.id })
          .where(eq(salaryCertificateAttributes.salaryCertificateId, (await certificateOf()).id))
          .catch((e: unknown) => e);

        expect(causeMessage(error)).toContain("cannot change once it is issued");
      });

      test("rejects a deletion of the attributes", async () => {
        const error = await db
          .delete(salaryCertificateAttributes)
          .where(eq(salaryCertificateAttributes.salaryCertificateId, (await certificateOf()).id))
          .catch((e: unknown) => e);

        expect(causeMessage(error)).toContain("cannot change once it is issued");
      });
    });
  });

  describe("check_salary_certificate_attributes_organization", () => {
    test("rejects attributes with another organization than their certificate", async () => {
      const [certificate] = await insertCertificate({});
      assertNonNullish(certificate);
      const otherOrganizationId = await createOrganization(db);

      const error = await db
        .insert(salaryCertificateAttributes)
        .values({ organizationId: otherOrganizationId, salaryCertificateId: certificate.id })
        .catch((e: unknown) => e);

      expect(causeMessage(error)).toContain(
        "organization_id must match the parent payroll.salary_certificates",
      );
    });

    test("rejects second attributes for a certificate", async () => {
      await issueJanuary();

      const error = await db
        .insert(salaryCertificateAttributes)
        .values({ organizationId, salaryCertificateId: (await certificateOf()).id })
        .catch((e: unknown) => e);

      expect(causeMessage(error)).toContain(
        "salary_certificate_attributes_salary_certificate_uidx",
      );
    });
  });

  describe("check_payslips_salary_certificate_issued", () => {
    const createPayslipIn = ({
      startOn,
      endOn,
      payslipEmploymentId = employmentId,
    }: {
      startOn: Date;
      endOn: Date;
      payslipEmploymentId?: string;
    }) =>
      createPayslip(db, organizationId, payslipEmploymentId, { startOn, endOn }).catch(
        (e: unknown) => e,
      );

    beforeEach(async () => {
      await setSocialInsuranceNumber();
      await issueDecember();
      await issueCertificateOf();
    });

    test("rejects a payslip in the year of an issued certificate", async () => {
      expect(
        causeMessage(
          await createPayslipIn({
            startOn: new Date("2026-12-01"),
            endOn: new Date("2026-12-31"),
          }),
        ),
      ).toContain("falls in a year whose salary certificate is issued");
    });

    test("rejects moving a draft payslip into the year of an issued certificate", async () => {
      const payslipId = await createPayslip(db, organizationId, employmentId, {
        startOn: new Date("2027-01-01"),
        endOn: new Date("2027-01-31"),
      });
      const decemberBatchId = await createBatch(db, organizationId, {
        startOn: new Date("2026-12-01"),
        endOn: new Date("2026-12-31"),
      });

      const error = await db
        .update(payslips)
        .set({
          batchId: decemberBatchId,
          startOn: new Date("2026-12-01"),
          endOn: new Date("2026-12-31"),
        })
        .where(eq(payslips.id, payslipId))
        .catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("falls in a year whose salary certificate is issued");
    });

    test("accepts a payslip in another year", async () => {
      const payslipId = await createPayslipIn({
        startOn: new Date("2027-01-01"),
        endOn: new Date("2027-01-31"),
      });

      expect(typeof payslipId).toBe("string");
    });

    test("rejects a payslip of another employment of the employee in the year", async () => {
      const otherEmployeeId = await createEmployee(db, organizationId);
      await db
        .update(employees)
        .set({ socialInsuranceNumber: "756.9876.5432.10" })
        .where(eq(employees.id, otherEmployeeId));
      const firstEmploymentId = await createEmployment(db, organizationId, otherEmployeeId, {
        startOn: new Date("2026-01-01"),
        endOn: new Date("2026-03-31"),
      });
      const reentryEmploymentId = await createEmployment(db, organizationId, otherEmployeeId, {
        startOn: new Date("2026-09-01"),
      });
      await issuePayslip({
        startOn: new Date("2026-12-01"),
        endOn: new Date("2026-12-31"),
        payslipEmploymentId: reentryEmploymentId,
      });
      const [certificate] = await certificatesOf(otherEmployeeId);
      assertNonNullish(certificate);
      await issueCertificate(certificate.id);

      expect(
        causeMessage(
          await createPayslipIn({
            startOn: new Date("2026-03-01"),
            endOn: new Date("2026-03-31"),
            payslipEmploymentId: firstEmploymentId,
          }),
        ),
      ).toContain("falls in a year whose salary certificate is issued");
    });

    test("accepts a payslip of another employee in the year", async () => {
      const otherEmployeeId = await createEmployee(db, organizationId);
      const otherEmploymentId = await createEmployment(db, organizationId, otherEmployeeId);

      const payslipId = await createPayslipIn({
        startOn: new Date("2026-12-01"),
        endOn: new Date("2026-12-31"),
        payslipEmploymentId: otherEmploymentId,
      });

      expect(typeof payslipId).toBe("string");
    });
  });

  describe("check_employments_salary_certificate_issued", () => {
    const updateEmployment = (
      values: Partial<Pick<typeof employments.$inferInsert, "startOn" | "endOn">>,
    ) =>
      db
        .update(employments)
        .set(values)
        .where(eq(employments.id, employmentId))
        .returning()
        .catch((e: unknown) => e);

    test("accepts an end in the year of a draft certificate", async () => {
      await issueJanuary();

      expect(await updateEmployment({ endOn: new Date("2026-11-30") })).toMatchObject([
        { endOn: new Date("2026-11-30") },
      ]);
    });

    describe("with an issued certificate", () => {
      beforeEach(async () => {
        await setSocialInsuranceNumber();
        await issueDecember();
        await issueCertificateOf();
      });

      test("rejects an end in the year of the certificate", async () => {
        expect(causeMessage(await updateEmployment({ endOn: new Date("2026-11-30") }))).toContain(
          "cannot change in a year whose salary certificate is issued",
        );
      });

      test("rejects a start in the year of the certificate", async () => {
        expect(causeMessage(await updateEmployment({ startOn: new Date("2026-02-01") }))).toContain(
          "cannot change in a year whose salary certificate is issued",
        );
      });

      test("accepts an end on the last day of the year of the certificate", async () => {
        expect(await updateEmployment({ endOn: new Date("2026-12-31") })).toMatchObject([
          { endOn: new Date("2026-12-31") },
        ]);
      });

      test("accepts an end in the next year", async () => {
        expect(await updateEmployment({ endOn: new Date("2027-03-31") })).toMatchObject([
          { endOn: new Date("2027-03-31") },
        ]);
      });
    });
  });

  describe("check_employments_added_or_deleted_salary_certificate_issued", () => {
    const endEmployment = (endOn: Date) =>
      db.update(employments).set({ endOn }).where(eq(employments.id, employmentId));

    beforeEach(async () => {
      await setSocialInsuranceNumber();
    });

    describe("adding an employment", () => {
      const createReentry = (startOn: Date) =>
        createEmployment(db, organizationId, employeeId, { startOn }).catch((e: unknown) => e);

      beforeEach(async () => {
        await endEmployment(new Date("2026-06-30"));
        await issuePayslip({ startOn: new Date("2026-06-01"), endOn: new Date("2026-06-30") });
      });

      test("accepts a re-entry in the year of a draft certificate", async () => {
        expect(typeof (await createReentry(new Date("2026-10-01")))).toBe("string");
      });

      test("rejects a re-entry in the year of an issued certificate", async () => {
        await issueCertificateOf();

        expect(causeMessage(await createReentry(new Date("2026-10-01")))).toContain(
          "cannot be added or deleted in a year whose salary certificate is issued",
        );
      });

      test("accepts a re-entry in the year after an issued certificate", async () => {
        await issueCertificateOf();

        expect(typeof (await createReentry(new Date("2027-01-01")))).toBe("string");
      });
    });

    describe("deleting an employment without payslips", () => {
      const deleteEmployment = () =>
        db
          .delete(employments)
          .where(eq(employments.id, employmentId))
          .returning()
          .catch((e: unknown) => e);

      beforeEach(async () => {
        await endEmployment(new Date("2026-03-31"));
        const reentryEmploymentId = await createEmployment(db, organizationId, employeeId, {
          startOn: new Date("2026-09-01"),
        });
        await issuePayslip({
          startOn: new Date("2026-12-01"),
          endOn: new Date("2026-12-31"),
          payslipEmploymentId: reentryEmploymentId,
        });
      });

      test("accepts it in the year of a draft certificate", async () => {
        expect(await deleteEmployment()).toHaveLength(1);
      });

      test("rejects it in the year of an issued certificate", async () => {
        await issueCertificateOf();

        expect(causeMessage(await deleteEmployment())).toContain(
          "cannot be added or deleted in a year whose salary certificate is issued",
        );
      });
    });
  });

  describe("check_system_wage_types_salary_certificate_issued", () => {
    const isSocialSecurity = () =>
      and(
        eq(systemWageTypes.organizationId, organizationId),
        eq(systemWageTypes.purpose, SystemWageTypePurpose.SOCIAL_SECURITY_CONTRIBUTION),
      );

    const replaceSystemWageType = async () => {
      const { id: wageTypeId } = await wageTypeByCode(db, organizationId, "1000");

      return db
        .update(systemWageTypes)
        .set({ wageTypeId })
        .where(isSocialSecurity())
        .returning()
        .catch((e: unknown) => e);
    };

    const deleteSystemWageType = () =>
      db
        .delete(systemWageTypes)
        .where(isSocialSecurity())
        .returning()
        .catch((e: unknown) => e);

    beforeEach(async () => {
      await setSocialInsuranceNumber();
      await issueDecember();
    });

    test("accepts replacing a system wage type while the certificate is a draft", async () => {
      expect(await replaceSystemWageType()).toHaveLength(1);
    });

    test("accepts deleting a system wage type while the certificate is a draft", async () => {
      expect(await deleteSystemWageType()).toHaveLength(1);
    });

    test("rejects replacing a system wage type once a certificate is issued", async () => {
      await issueCertificateOf();

      expect(causeMessage(await replaceSystemWageType())).toContain(
        "is used by an issued salary certificate and cannot be replaced or deleted",
      );
    });

    test("rejects deleting a system wage type once a certificate is issued", async () => {
      await issueCertificateOf();

      expect(causeMessage(await deleteSystemWageType())).toContain(
        "is used by an issued salary certificate and cannot be replaced or deleted",
      );
    });
  });

  describe("check_wage_types_editable", () => {
    const issueDecemberWithLine = async () => {
      const { id: wageTypeId } = await wageTypeByCode(db, organizationId, "1000");
      const payslipId = await createPayslip(db, organizationId, employmentId, {
        startOn: new Date("2026-12-01"),
        endOn: new Date("2026-12-31"),
      });
      await db
        .insert(payslipLines)
        .values({ organizationId, payslipId, wageTypeId, quantity: 1, unitPrice: 700000n });
      await db
        .update(payslips)
        .set({ status: PayslipStatus.ISSUED })
        .where(eq(payslips.id, payslipId));
    };

    const updateWageType = async ({
      code,
      ...values
    }: { code: string } & Partial<
      Pick<typeof wageTypes.$inferInsert, "kind" | "salaryCertificateBox">
    >) => {
      const { id } = await wageTypeByCode(db, organizationId, code);

      return db
        .update(wageTypes)
        .set(values)
        .where(eq(wageTypes.id, id))
        .returning()
        .catch((e: unknown) => e);
    };

    beforeEach(async () => {
      await setSocialInsuranceNumber();
      await issueDecemberWithLine();
    });

    test("rejects changing the box of a wage type used by an issued certificate", async () => {
      await issueCertificateOf();

      expect(
        causeMessage(
          await updateWageType({ code: "1000", salaryCertificateBox: SalaryCertificateBox.BOX_3 }),
        ),
      ).toContain("is used by an issued salary certificate");
    });

    test("accepts changing the box of a wage type used by a draft certificate", async () => {
      expect(
        await updateWageType({ code: "1000", salaryCertificateBox: SalaryCertificateBox.BOX_3 }),
      ).toMatchObject([{ salaryCertificateBox: SalaryCertificateBox.BOX_3 }]);
    });

    test("accepts changing the box of a wage type an issued certificate does not count", async () => {
      await issueCertificateOf();

      expect(
        await updateWageType({ code: "1200", salaryCertificateBox: SalaryCertificateBox.BOX_3 }),
      ).toMatchObject([{ salaryCertificateBox: SalaryCertificateBox.BOX_3 }]);
    });

    test("rejects changing the box of a system wage type once a certificate is issued", async () => {
      await issueCertificateOf();

      expect(
        causeMessage(
          await updateWageType({ code: "5010", salaryCertificateBox: SalaryCertificateBox.BOX_3 }),
        ),
      ).toContain("is used by an issued salary certificate");
    });

    test("rejects changing the kind of a system wage type once a certificate is issued", async () => {
      await issueCertificateOf();

      expect(
        causeMessage(await updateWageType({ code: "5010", kind: WageTypeKind.EARNING })),
      ).toContain("is used by an issued salary certificate");
    });
  });
});
