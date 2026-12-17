import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { assertNonNullish, type Nullable } from "@usenullish/nullish-common";
import { envDbUrl } from "@usenullish/nullish-env";
import {
  CivilStatus,
  DbSchema,
  LegalSex,
  SalaryCertificateMarker,
} from "@usenullish/nullish-schema/db";
import { asc, desc } from "drizzle-orm";
import {
  listSalaryCertificates,
  loadSalaryCertificateSummaries,
} from "../../../src/payroll/_helpers/salary-certificate-summaries";
import { createOrganization, resetDb, seedUsers, TEST_USER_ID } from "../../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const employees = DbSchema.Payroll.Employees.EmployeesSchema;
const certificates = DbSchema.Payroll.SalaryCertificates.SalaryCertificatesSchema;
const attributes = DbSchema.Payroll.SalaryCertificates.SalaryCertificateAttributesSchema;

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

describe("payroll/_helpers/salary-certificate-summaries", () => {
  let organizationId: string;
  let employeeId: string;
  let previous: Awaited<ReturnType<typeof createCertificate>>;
  let current: Awaited<ReturnType<typeof createCertificate>>;

  const list = ({
    id = employeeId,
    direction = "desc",
    limit = 100,
    offset = 0,
  }: {
    id?: string;
    direction?: "asc" | "desc";
    limit?: number;
    offset?: number;
  } = {}) =>
    db.transaction((tx) =>
      listSalaryCertificates({
        tx,
        employeeId: id,
        orderBy: [direction === "asc" ? asc(certificates.year) : desc(certificates.year)],
        pagination: { limit, offset },
      }),
    );

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);

    organizationId = await createOrganization(db, TEST_USER_ID);

    employeeId = await createEmployee({ organizationId });
    previous = await createCertificate({ organizationId, employeeId, year: 2025 });
    current = await createCertificate({ organizationId, employeeId, year: 2026 });

    await db.insert(attributes).values({
      organizationId,
      salaryCertificateId: current.id,
      markers: [SalaryCertificateMarker.CANTEEN_MEALS],
      remarks: "Part-time",
    });

    await createCertificate({
      organizationId,
      employeeId: await createEmployee({ organizationId }),
    });
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  describe("listSalaryCertificates", () => {
    test("returns the certificates of the employee only, in the given order", async () => {
      expect((await list()).map(({ id }) => id)).toEqual([current.id, previous.id]);
      expect((await list({ direction: "asc" })).map(({ id }) => id)).toEqual([
        previous.id,
        current.id,
      ]);
    });

    test("paginates", async () => {
      expect((await list({ limit: 1, offset: 1 })).map(({ id }) => id)).toEqual([previous.id]);
    });

    test("returns nothing for an employee without certificates", async () => {
      expect(await list({ id: await createEmployee({ organizationId }) })).toEqual([]);
    });
  });

  describe("loadSalaryCertificateSummaries", () => {
    test("returns each certificate with its attributes, or null", async () => {
      const summaries = await db.transaction((tx) =>
        loadSalaryCertificateSummaries({ tx, certificates: [current, previous] }),
      );

      expect(summaries.map(({ certificate: { id } }) => id)).toEqual([current.id, previous.id]);

      const [withAttributes, withoutAttributes] = summaries;

      expect(withAttributes?.attributes).toMatchObject({
        salaryCertificateId: current.id,
        markers: [SalaryCertificateMarker.CANTEEN_MEALS],
        otherBenefits: null,
        remarks: "Part-time",
      });
      expect(withoutAttributes?.attributes).toBeNull();
    });
  });
});
