import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  spyOn,
  test,
} from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { assertNonNullish, type Nullable } from "@usenullish/nullish-common";
import { envDbUrl } from "@usenullish/nullish-env";
import {
  CivilStatus,
  DbSchema,
  LegalSex,
  SalaryCertificateStatus,
} from "@usenullish/nullish-schema/db";
import { IssueSalaryCertificateService } from "../../../src/payroll/services/salary-certificate.issue";
import { EngineError } from "../../../src/errors";
import { eq } from "drizzle-orm";
import {
  createOrganization,
  insertEmployment,
  resetDb,
  seedUsers,
  TEST_MISSING_ID,
  TEST_OTHER_USER_ID,
  TEST_USER_ID,
  workingScheduleIdOf,
} from "../../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const employees = DbSchema.Payroll.Employees.EmployeesSchema;
const certificates = DbSchema.Payroll.SalaryCertificates.SalaryCertificatesSchema;

describe("payroll/services/salary-certificate.issue", () => {
  let orgId: string;

  const createCertificate = async ({
    socialInsuranceNumber,
  }: {
    socialInsuranceNumber: Nullable<string>;
  }) => {
    const [employee] = await db
      .insert(employees)
      .values({
        organizationId: orgId,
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

    const [certificate] = await db
      .insert(certificates)
      .values({ organizationId: orgId, employeeId: employee.id, year: 2026 })
      .returning();
    assertNonNullish(certificate);
    return certificate;
  };

  const read = async (id: string) => {
    const [row] = await db.select().from(certificates).where(eq(certificates.id, id));
    return row;
  };

  const service = ({ id, userId = TEST_USER_ID }: { id: string; userId?: string }) =>
    IssueSalaryCertificateService.create({ db, userId, salaryCertificateId: id });

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);

    orgId = await createOrganization(db, TEST_USER_ID);
    await createOrganization(db, TEST_OTHER_USER_ID);
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  test("issues the certificate and bumps the version", async () => {
    const certificate = await createCertificate({ socialInsuranceNumber: "756.1234.5678.97" });

    const result = await service({ id: certificate.id }).issue({
      values: { version: certificate.version },
    });

    if (result.status === "error") {
      throw result.err;
    }

    expect(result.result.status).toBe(SalaryCertificateStatus.ISSUED);
    expect(result.result.version).toBe(certificate.version + 1);
  });

  describe("errors", () => {
    let consoleErrorSpy: ReturnType<typeof spyOn>;

    beforeEach(() => {
      consoleErrorSpy = spyOn(console, "error").mockImplementation(() => {});
    });

    afterEach(() => {
      consoleErrorSpy.mockRestore();
    });

    test("returns an EngineError without the social insurance number of the employee", async () => {
      const certificate = await createCertificate({ socialInsuranceNumber: null });

      const result = await service({ id: certificate.id }).issue({
        values: { version: certificate.version },
      });

      if (result.status === "success") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.err).toBeInstanceOf(EngineError);
      expect(result.err).toHaveProperty(
        "message",
        `Salary certificate ${certificate.id} cannot be issued without the social insurance number of its employee`,
      );
      expect((await read(certificate.id))?.status).toBe(SalaryCertificateStatus.DRAFT);
    });

    test("returns an EngineError for an issued certificate", async () => {
      const certificate = await createCertificate({ socialInsuranceNumber: "756.9876.5432.10" });

      const issued = await service({ id: certificate.id }).issue({
        values: { version: certificate.version },
      });

      if (issued.status === "error") {
        throw issued.err;
      }

      const result = await service({ id: certificate.id }).issue({
        values: { version: issued.result.version },
      });

      if (result.status === "success") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.err).toBeInstanceOf(EngineError);
      expect(result.err).toHaveProperty(
        "message",
        `Salary certificate ${certificate.id} is issued and cannot be issued`,
      );
    });

    test("returns the refusal of the database for an employee not paid up to the end of the year", async () => {
      const certificate = await createCertificate({ socialInsuranceNumber: "756.1111.2222.33" });

      await insertEmployment({
        db,
        organizationId: orgId,
        employeeId: certificate.employeeId,
        startOn: new Date("2026-01-01"),
        workingScheduleId: await workingScheduleIdOf(db, orgId),
      });

      const result = await service({ id: certificate.id }).issue({
        values: { version: certificate.version },
      });

      if (result.status === "success") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.err instanceof Error && result.err.cause instanceof Error).toBeTrue();
      expect((result.err as Error & { cause: Error }).cause.message).toContain(
        `Salary certificate ${certificate.id} cannot be issued before its employee is paid up to the end of the year or their exit`,
      );
      expect((await read(certificate.id))?.status).toBe(SalaryCertificateStatus.DRAFT);
    });

    test("returns an error for a certificate that does not exist", async () => {
      const result = await service({ id: TEST_MISSING_ID }).issue({ values: { version: 1 } });

      expect(result.status).toBe("error");
    });

    test("returns an error on a stale version", async () => {
      const certificate = await createCertificate({ socialInsuranceNumber: "756.4444.5555.66" });

      const result = await service({ id: certificate.id }).issue({
        values: { version: certificate.version + 1 },
      });

      expect(result.status).toBe("error");
      expect((await read(certificate.id))?.status).toBe(SalaryCertificateStatus.DRAFT);
    });

    test("returns an error to a user outside the organization", async () => {
      const certificate = await createCertificate({ socialInsuranceNumber: "756.7777.8888.99" });

      const result = await service({ id: certificate.id, userId: TEST_OTHER_USER_ID }).issue({
        values: { version: certificate.version },
      });

      expect(result.status).toBe("error");
      expect((await read(certificate.id))?.status).toBe(SalaryCertificateStatus.DRAFT);
    });
  });
});
