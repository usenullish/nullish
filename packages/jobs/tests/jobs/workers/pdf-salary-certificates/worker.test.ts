import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { eq } from "drizzle-orm";
import { assertNonNullish } from "@usenullish/nullish-common";
import { envDbUrl } from "@usenullish/nullish-env";
import {
  DbSchema,
  DefaultTemplateLanguage,
  PayslipStatus,
  SalaryCertificateBox,
  SalaryCertificateStatus,
} from "@usenullish/nullish-schema/db";
import { type Jobs, PdfSalaryCertificatesOutput } from "@usenullish/nullish-schema/jobs";
import { withDbContext } from "../../../../src/_db";
import { PdfSalaryCertificatesWorker } from "../../../../src/jobs/workers/pdf-salary-certificates/worker";
import {
  createBatch,
  createContact,
  createEmployee,
  createEmployment,
  createOrganization,
  createPayslip,
  resetDb,
  seedUser,
  TEST_OTHER_USER_ID,
  TEST_USER_ID,
  wageTypeIdByCode,
} from "../../../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const employees = DbSchema.Payroll.Employees.EmployeesSchema;
const certificates = DbSchema.Payroll.SalaryCertificates.SalaryCertificatesSchema;
const payslips = DbSchema.Payroll.Payslips.PayslipsSchema;
const payslipLines = DbSchema.Payroll.Payslips.PayslipLinesSchema;

type Payload = Jobs["PdfSalaryCertificates"]["Payload"];

describe("PdfSalaryCertificatesWorker", () => {
  let organizationId: string;
  let contactId: string;

  beforeAll(async () => {
    await resetDb({ db });
    await seedUser({ db });
    await seedUser({ db, userId: TEST_OTHER_USER_ID });
  });

  afterAll(async () => {
    await resetDb({ db });
    await client.close();
  });

  beforeEach(async () => {
    organizationId = await createOrganization({ db, withAddress: true });
    contactId = await createContact({ db, organizationId });
  });

  const createEmployeeWithCertificate = async ({
    firstName,
    employed = true,
  }: {
    firstName: string;
    employed?: boolean;
  }): Promise<{ employeeId: string; filename: `${string}.pdf` }> => {
    const employeeId = await createEmployee({ db, organizationId });

    const [employee] = await db
      .update(employees)
      .set({ firstName })
      .where(eq(employees.id, employeeId))
      .returning();
    assertNonNullish(employee);

    if (employed) {
      await createEmployment({ db, organizationId, employeeId });
    }

    await db.insert(certificates).values({ organizationId, employeeId, year: 2026 });

    return { employeeId, filename: `2026-${employee.number}-Muster-${firstName}.pdf` };
  };

  const prepare = ({ employeeIds, ...rest }: Pick<Payload, "employeeIds"> & Partial<Payload>) =>
    withDbContext((dbContext) =>
      PdfSalaryCertificatesWorker.create({
        payload: {
          userId: TEST_USER_ID,
          organizationId,
          contactId,
          year: 2026,
          language: DefaultTemplateLanguage.EN,
          output: PdfSalaryCertificatesOutput.Joined,
          employeeIds,
          ...rest,
        },
      }).prepare({ dbContext }),
    );

  const prepareDocuments = async (payload: Parameters<typeof prepare>[0]) => {
    const result = await prepare(payload);

    if (result.status === "error") {
      throw result.err;
    }

    return result.result;
  };

  describe("output", () => {
    test("returns one document with every certificate when joined", async () => {
      const anne = await createEmployeeWithCertificate({ firstName: "Anne" });
      const hans = await createEmployeeWithCertificate({ firstName: "Hans" });

      const { data } = await prepareDocuments({
        employeeIds: [anne.employeeId, hans.employeeId],
      });

      expect(data.map(({ filename }) => filename)).toEqual(["2026.pdf"]);
      expect(
        data
          .flatMap(({ data: { nullish } }) => nullish.certificates)
          .map(({ employee: { firstName } }) => firstName)
          .toSorted(),
      ).toEqual(["Anne", "Hans"]);
    });

    test("returns one document per certificate named after the employee when split", async () => {
      const anne = await createEmployeeWithCertificate({ firstName: "Anne" });
      const hans = await createEmployeeWithCertificate({ firstName: "Hans" });

      const { data } = await prepareDocuments({
        employeeIds: [anne.employeeId, hans.employeeId],
        output: PdfSalaryCertificatesOutput.Split,
      });

      expect(
        data
          .map(({ filename, data: { nullish } }) => ({
            filename,
            firstNames: nullish.certificates.map(({ employee: { firstName } }) => firstName),
          }))
          .toSorted((a, b) => a.filename.localeCompare(b.filename)),
      ).toEqual(
        [
          { filename: anne.filename, firstNames: ["Anne"] },
          { filename: hans.filename, firstNames: ["Hans"] },
        ].toSorted((a, b) => a.filename.localeCompare(b.filename)),
      );
    });
  });

  describe("language", () => {
    test.each(Object.values(DefaultTemplateLanguage))(
      "returns the template in %s",
      async (language) => {
        const { employeeId } = await createEmployeeWithCertificate({ firstName: "Anne" });

        const { html } = await prepareDocuments({ employeeIds: [employeeId], language });

        expect(html).toContain(`<html lang="${language}"`);
        expect(html).toContain("nullish.certificates");
      },
    );
  });

  describe("contact", () => {
    test("returns the contact", async () => {
      const { employeeId } = await createEmployeeWithCertificate({ firstName: "Anne" });

      const { data } = await prepareDocuments({ employeeIds: [employeeId] });

      expect(data[0]?.data.nullish.contact).toEqual({
        firstName: "Petra",
        lastName: "Meier",
        phone: "+41440000000",
      });
    });

    test("returns an error when the contact has no phone", async () => {
      const { employeeId } = await createEmployeeWithCertificate({ firstName: "Anne" });

      const result = await prepare({
        employeeIds: [employeeId],
        contactId: await createContact({ db, organizationId, phone: null }),
      });

      expect(result).toMatchObject({
        status: "error",
        err: expect.objectContaining({ message: expect.stringContaining("has no phone number") }),
      });
    });

    test("returns an error for a contact of another organization", async () => {
      const { employeeId } = await createEmployeeWithCertificate({ firstName: "Anne" });
      const otherOrganizationId = await createOrganization({ db, withAddress: false });

      const result = await prepare({
        employeeIds: [employeeId],
        contactId: await createContact({ db, organizationId: otherOrganizationId }),
      });

      expect(result).toMatchObject({
        status: "error",
        err: expect.objectContaining({ message: expect.stringContaining("was not found") }),
      });
    });
  });

  describe("certificate", () => {
    test("returns a draft certificate", async () => {
      const { employeeId } = await createEmployeeWithCertificate({ firstName: "Anne" });

      const { data } = await prepareDocuments({ employeeIds: [employeeId] });

      expect(data[0]?.data.nullish.certificates[0]?.status).toBe(SalaryCertificateStatus.DRAFT);
    });

    test("returns the amounts and the kinds of the issued payslips in the language", async () => {
      const employeeId = await createEmployee({ db, organizationId });
      const { employmentId, positionId } = await createEmployment({
        db,
        organizationId,
        employeeId,
      });
      const batchId = await createBatch({ db, organizationId });
      const payslipId = await createPayslip({
        db,
        organizationId,
        batchId,
        employmentId,
        positionId,
      });
      await db.insert(payslipLines).values([
        {
          organizationId,
          payslipId,
          wageTypeId: await wageTypeIdByCode({ db, organizationId, code: "1000" }),
          quantity: 1,
          unitPrice: 60_000n,
        },
        {
          organizationId,
          payslipId,
          wageTypeId: await wageTypeIdByCode({ db, organizationId, code: "1210" }),
          quantity: 1,
          unitPrice: 20_000n,
        },
      ]);
      await db
        .update(payslips)
        .set({ status: PayslipStatus.ISSUED })
        .where(eq(payslips.id, payslipId));

      const { data } = await prepareDocuments({
        employeeIds: [employeeId],
        language: DefaultTemplateLanguage.DE,
      });
      const certificate = data[0]?.data.nullish.certificates[0];

      expect(certificate?.boxes[SalaryCertificateBox.BOX_1]).toBe("600");
      expect(certificate?.boxes[SalaryCertificateBox.BOX_3]).toBe("200");
      expect(certificate?.grossSalary).toBe("800");
      expect(certificate?.kinds[SalaryCertificateBox.BOX_3]).toBe("Bonuszahlung");
      expect(certificate?.startOn).toBe("01.01.2026");
      expect(certificate?.endOn).toBe("31.12.2026");
    });
  });

  describe("errors", () => {
    test("returns an error when an employee has no certificate of the year", async () => {
      const { employeeId } = await createEmployeeWithCertificate({ firstName: "Anne" });
      const withoutCertificateId = await createEmployee({ db, organizationId });

      const result = await prepare({ employeeIds: [employeeId, withoutCertificateId] });

      expect(result).toMatchObject({
        status: "error",
        err: new Error("Some employees have no salary certificate of 2026 in the organization"),
      });
    });

    test("returns an error when the employee has no employment in the year", async () => {
      const { employeeId } = await createEmployeeWithCertificate({
        firstName: "Anne",
        employed: false,
      });

      const result = await prepare({ employeeIds: [employeeId] });

      expect(result).toMatchObject({
        status: "error",
        err: expect.objectContaining({
          message: expect.stringContaining("has no employment in 2026"),
        }),
      });
    });

    test("returns an error to a user outside the organization", async () => {
      const { employeeId } = await createEmployeeWithCertificate({ firstName: "Anne" });

      const { status } = await prepare({ employeeIds: [employeeId], userId: TEST_OTHER_USER_ID });

      expect(status).toBe("error");
    });
  });
});
