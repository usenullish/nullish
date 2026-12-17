import { afterAll, beforeAll, describe, expect, test } from "bun:test";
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
import { eq } from "drizzle-orm";
import {
  getSalaryCertificate,
  issueSalaryCertificate,
} from "../../../src/payroll/_helpers/salary-certificates";
import {
  createOrganization,
  resetDb,
  seedUsers,
  TEST_MISSING_ID,
  TEST_USER_ID,
} from "../../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const employees = DbSchema.Payroll.Employees.EmployeesSchema;
const certificates = DbSchema.Payroll.SalaryCertificates.SalaryCertificatesSchema;

const createEmployee = async ({
  organizationId,
  socialInsuranceNumber = null,
}: {
  organizationId: string;
  socialInsuranceNumber?: Nullable<string>;
}): Promise<string> => {
  const [row] = await db
    .insert(employees)
    .values({
      organizationId,
      lastName: "Muster",
      firstName: "Anne",
      socialInsuranceNumber,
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

const createCertificate = async ({
  organizationId,
  employeeId,
  year = 2026,
}: {
  organizationId: string;
  employeeId: string;
  year?: number;
}) => {
  const [row] = await db
    .insert(certificates)
    .values({ organizationId, employeeId, year })
    .returning();
  assertNonNullish(row);
  return row;
};

describe("payroll/_helpers/salary-certificates", () => {
  let organizationId: string;

  const get = (args: Omit<Parameters<typeof getSalaryCertificate>[0], "tx">) =>
    db.transaction((tx) => getSalaryCertificate({ tx, ...args }));

  const issue = (args: Omit<Parameters<typeof issueSalaryCertificate>[0], "tx">) =>
    db.transaction((tx) => issueSalaryCertificate({ tx, ...args }));

  const read = async (id: string) => {
    const [row] = await db.select().from(certificates).where(eq(certificates.id, id));
    return row;
  };

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);

    organizationId = await createOrganization(db, TEST_USER_ID);
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  describe("getSalaryCertificate", () => {
    test("returns the certificate", async () => {
      const employeeId = await createEmployee({ organizationId });
      const certificate = await createCertificate({ organizationId, employeeId });

      expect(await get({ id: certificate.id })).toMatchObject({
        id: certificate.id,
        employeeId,
        year: 2026,
        status: SalaryCertificateStatus.DRAFT,
      });
    });

    test("throws for a missing certificate", async () => {
      await expect(get({ id: TEST_MISSING_ID })).rejects.toThrow();
    });
  });

  describe("issueSalaryCertificate", () => {
    test("issues the certificate and bumps the version", async () => {
      const certificate = await createCertificate({
        organizationId,
        employeeId: await createEmployee({
          organizationId,
          socialInsuranceNumber: "756.1234.5678.97",
        }),
      });

      const issued = await issue({ id: certificate.id, version: certificate.version });

      expect(issued).toMatchObject({
        id: certificate.id,
        status: SalaryCertificateStatus.ISSUED,
        version: certificate.version + 1,
      });
      expect((await read(certificate.id))?.status).toBe(SalaryCertificateStatus.ISSUED);
    });

    test("throws when the database refuses it", async () => {
      const certificate = await createCertificate({
        organizationId,
        employeeId: await createEmployee({ organizationId }),
      });

      await expect(issue({ id: certificate.id, version: certificate.version })).rejects.toThrow();
      expect((await read(certificate.id))?.status).toBe(SalaryCertificateStatus.DRAFT);
    });

    test("throws on a stale version", async () => {
      const certificate = await createCertificate({
        organizationId,
        employeeId: await createEmployee({
          organizationId,
          socialInsuranceNumber: "756.9876.5432.10",
        }),
      });

      await expect(
        issue({ id: certificate.id, version: certificate.version + 1 }),
      ).rejects.toThrow();
      expect((await read(certificate.id))?.status).toBe(SalaryCertificateStatus.DRAFT);
    });

    test("throws for a missing certificate", async () => {
      await expect(issue({ id: TEST_MISSING_ID, version: 1 })).rejects.toThrow();
    });
  });
});
