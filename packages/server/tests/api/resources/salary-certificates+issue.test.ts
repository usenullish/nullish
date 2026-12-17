import { describe, expect, test } from "bun:test";
import { assertNonNullish, type Nullable } from "@usenullish/nullish-common";
import { ApiSchema, CommonSchema, ErrorCode } from "@usenullish/nullish-schema/server";
import {
  CivilStatus,
  DbSchema,
  LegalSex,
  SalaryCertificateStatus,
} from "@usenullish/nullish-schema/db";
import { eq } from "drizzle-orm";
import { SalaryCertificatesIssueHandlers } from "../../../src/api/resources/_salary-certificates+issue";
import { ResourceTest, type TestUser } from "./_test-utils";

const employees = DbSchema.Payroll.Employees.EmployeesSchema;
const certificates = DbSchema.Payroll.SalaryCertificates.SalaryCertificatesSchema;

describe("salary certificate issue", () => {
  const context = ResourceTest.init({ resource: SalaryCertificatesIssueHandlers });

  const createCertificate = async ({
    socialInsuranceNumber = "756.1234.5678.97",
  }: {
    socialInsuranceNumber?: Nullable<string>;
  } = {}) => {
    const [employee] = await context.db
      .insert(employees)
      .values({
        organizationId: context.organizationId,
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
        socialInsuranceNumber,
      })
      .returning();
    assertNonNullish(employee);

    const [certificate] = await context.db
      .insert(certificates)
      .values({ organizationId: context.organizationId, employeeId: employee.id, year: 2026 })
      .returning();
    assertNonNullish(certificate);
    return certificate;
  };

  const certificateStatus = async (id: string) => {
    const [row] = await context.db.select().from(certificates).where(eq(certificates.id, id));
    return row?.status;
  };

  const issue = ({
    certificateId,
    user,
    body,
  }: {
    certificateId: string;
    user?: TestUser;
    body: Record<string, unknown>;
  }): Promise<Response> =>
    context.request({
      path: `/payroll/salary-certificates/${certificateId}/issue`,
      method: "POST",
      user,
      body,
    });

  test("answers 401 without a session", async () => {
    const { id, version } = await createCertificate();

    const response = await issue({ certificateId: id, body: { version } });

    expect(response.status).toBe(401);
    expect(await certificateStatus(id)).toBe(SalaryCertificateStatus.DRAFT);
  });

  test("answers 400 for an invalid certificate id", async () => {
    const response = await issue({
      certificateId: "not-a-uuid",
      user: context.owner,
      body: { version: 1 },
    });

    expect(response.status).toBe(400);
  });

  test("answers 400 without a version", async () => {
    const { id } = await createCertificate();

    const response = await issue({ certificateId: id, user: context.owner, body: {} });

    expect(response.status).toBe(400);
    expect(await certificateStatus(id)).toBe(SalaryCertificateStatus.DRAFT);
  });

  test("issues a draft certificate", async () => {
    const { id, version } = await createCertificate();

    const response = await issue({ certificateId: id, user: context.owner, body: { version } });

    expect(response.status).toBe(200);

    const { certificate } =
      ApiSchema.SalaryCertificatesIssue.IssueSalaryCertificateResponseSchema.parse(
        await response.json(),
      );

    expect(certificate.id).toBe(id);
    expect(certificate.status).toBe(SalaryCertificateStatus.ISSUED);
    expect(certificate.version).toBe(version + 1);
    expect(await certificateStatus(id)).toBe(SalaryCertificateStatus.ISSUED);
  });

  test("answers 422 with the reason for an employee without social insurance number", async () => {
    const { id, version } = await createCertificate({ socialInsuranceNumber: null });

    const response = await issue({ certificateId: id, user: context.owner, body: { version } });

    expect(response.status).toBe(422);

    const { code, error } = CommonSchema.Error.ErrorSchema.parse(await response.json());

    expect(code).toBe(ErrorCode.REJECTED);
    expect(error).toBe(
      `Salary certificate ${id} cannot be issued without the social insurance number of its employee`,
    );
    expect(context.consoleError).toHaveBeenCalled();
    expect(await certificateStatus(id)).toBe(SalaryCertificateStatus.DRAFT);
  });

  test("answers 422 with the reason for an issued certificate", async () => {
    const { id, version } = await createCertificate();
    await issue({ certificateId: id, user: context.owner, body: { version } });

    const response = await issue({
      certificateId: id,
      user: context.owner,
      body: { version: version + 1 },
    });

    expect(response.status).toBe(422);

    const { code, error } = CommonSchema.Error.ErrorSchema.parse(await response.json());

    expect(code).toBe(ErrorCode.REJECTED);
    expect(error).toBe(`Salary certificate ${id} is issued and cannot be issued`);
    expect(context.consoleError).toHaveBeenCalled();
  });

  test("changes nothing for a user outside the organization", async () => {
    const { id, version } = await createCertificate();

    const response = await issue({ certificateId: id, user: context.outsider, body: { version } });

    expect(response.status).toBe(500);
    expect(context.consoleError).toHaveBeenCalled();
    expect(await certificateStatus(id)).toBe(SalaryCertificateStatus.DRAFT);
  });
});
