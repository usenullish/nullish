import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { assertNonNullish } from "@usenullish/nullish-common";
import { envDbUrl } from "@usenullish/nullish-env";
import {
  CivilStatus,
  DbSchema,
  LegalSex,
  SalaryCertificateMarker,
} from "@usenullish/nullish-schema/db";
import { DbCollectionSalaryCertificateSummaries } from "../../../src/payroll/composites/salary-certificate-summaries";
import {
  createOrganization,
  resetDb,
  seedUsers,
  TEST_OTHER_USER_ID,
  TEST_USER_ID,
} from "../../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const employees = DbSchema.Payroll.Employees.EmployeesSchema;
const certificates = DbSchema.Payroll.SalaryCertificates.SalaryCertificatesSchema;
const attributes = DbSchema.Payroll.SalaryCertificates.SalaryCertificateAttributesSchema;

const createEmployee = async (organizationId: string): Promise<string> => {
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

const createCertificate = async ({
  organizationId,
  employeeId,
  year,
}: {
  organizationId: string;
  employeeId: string;
  year: number;
}): Promise<string> => {
  const [row] = await db
    .insert(certificates)
    .values({ organizationId, employeeId, year })
    .returning();
  assertNonNullish(row);
  return row.id;
};

describe("payroll/composites/salary-certificate-summaries", () => {
  let orgId: string;
  let employeeId: string;
  let firstId: string;
  let secondId: string;

  const list = async ({
    foreignKeyId = employeeId,
    userId = TEST_USER_ID,
  }: {
    foreignKeyId?: string;
    userId?: string;
  } = {}) => {
    const result = await DbCollectionSalaryCertificateSummaries.create({
      db,
      userId,
      foreignKeyId,
    }).list({
      pagination: { limit: 100, offset: 0 },
      sort: { field: "year", direction: "desc" },
    });

    if (result.status === "error") {
      throw result.err;
    }

    return result.result.data;
  };

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);

    orgId = await createOrganization(db, TEST_USER_ID);
    await createOrganization(db, TEST_OTHER_USER_ID);

    employeeId = await createEmployee(orgId);
    firstId = await createCertificate({ organizationId: orgId, employeeId, year: 2025 });
    secondId = await createCertificate({ organizationId: orgId, employeeId, year: 2026 });
    await db.insert(attributes).values({
      organizationId: orgId,
      salaryCertificateId: secondId,
      markers: [SalaryCertificateMarker.FREE_TRANSPORT],
      remarks: "Part-time",
    });

    await createCertificate({
      organizationId: orgId,
      employeeId: await createEmployee(orgId),
      year: 2026,
    });
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  test("lists the certificates of the employee only, sorted by year", async () => {
    const data = await list();

    expect(data.map(({ certificate }) => certificate.id)).toEqual([secondId, firstId]);
  });

  test("returns each certificate with its attributes", async () => {
    const [second] = await list();

    expect(second?.attributes).toMatchObject({
      salaryCertificateId: secondId,
      markers: [SalaryCertificateMarker.FREE_TRANSPORT],
      otherBenefits: null,
      remarks: "Part-time",
    });
  });

  test("returns null attributes for a certificate without", async () => {
    const [, first] = await list();

    expect(first?.attributes).toBeNull();
  });

  test("returns nothing to a user outside the organization", async () => {
    expect(await list({ userId: TEST_OTHER_USER_ID })).toEqual([]);
  });
});
