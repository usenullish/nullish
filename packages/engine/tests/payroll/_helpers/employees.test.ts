import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { asc } from "drizzle-orm";
import { assertNonNullish, type Nullable } from "@usenullish/nullish-common";
import { envDbUrl } from "@usenullish/nullish-env";
import { CivilStatus, DbSchema, LegalSex } from "@usenullish/nullish-schema/db";
import {
  buildEmployeesWhere,
  getEmployee,
  hasCertificateEmployeeWithoutSocialInsuranceNumber,
  listEmployees,
} from "../../../src/payroll/_helpers/employees";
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
  lastName,
  firstName,
  socialInsuranceNumber = null,
}: {
  organizationId: string;
  lastName: string;
  firstName: string;
  socialInsuranceNumber?: Nullable<string>;
}): Promise<string> => {
  const [row] = await db
    .insert(employees)
    .values({
      organizationId,
      lastName,
      firstName,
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

describe("payroll/_helpers/employees", () => {
  let organizationId: string;
  let otherOrganizationId: string;

  const list = ({
    organizationId: id = organizationId,
    limit = 100,
    offset = 0,
    filters,
  }: {
    organizationId?: string;
    limit?: number;
    offset?: number;
    filters?: Parameters<typeof listEmployees>[0]["filters"];
  } = {}) =>
    db.transaction((tx) =>
      listEmployees({
        tx,
        organizationId: id,
        filters,
        orderBy: [asc(employees.lastName)],
        pagination: { limit, offset },
      }),
    );

  const lastNames = (rows: Awaited<ReturnType<typeof list>>): string[] =>
    rows.map(({ lastName }) => lastName);

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);

    organizationId = await createOrganization(db, TEST_USER_ID);
    otherOrganizationId = await createOrganization(db, TEST_USER_ID);

    await createEmployee({ organizationId, lastName: "Muster", firstName: "Anne" });
    await createEmployee({
      organizationId,
      lastName: "Keller",
      firstName: "Jonas",
      socialInsuranceNumber: "756.1234.5678.97",
    });
    await createEmployee({ organizationId, lastName: "Weber", firstName: "Lea" });
    await createEmployee({
      organizationId: otherOrganizationId,
      lastName: "Muster",
      firstName: "Marc",
    });
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  describe("getEmployee", () => {
    test("returns the employee", async () => {
      const id = await createEmployee({
        organizationId: await createOrganization(db, TEST_USER_ID),
        lastName: "Huber",
        firstName: "Nina",
        socialInsuranceNumber: "756.9876.5432.10",
      });

      expect(await db.transaction((tx) => getEmployee({ tx, id }))).toMatchObject({
        id,
        lastName: "Huber",
        socialInsuranceNumber: "756.9876.5432.10",
      });
    });

    test("throws for a missing employee", async () => {
      await expect(
        db.transaction((tx) => getEmployee({ tx, id: TEST_MISSING_ID })),
      ).rejects.toThrow();
    });
  });

  describe("buildEmployeesWhere", () => {
    test("returns no condition without a search", () => {
      expect(buildEmployeesWhere({})).toBeUndefined();
    });

    test("returns no condition for an empty search", () => {
      expect(buildEmployeesWhere({ search: "" })).toBeUndefined();
    });

    test("returns a condition for a search", () => {
      expect(buildEmployeesWhere({ search: "muster" })).toBeDefined();
    });
  });

  describe("listEmployees", () => {
    test("returns the employees of the organization only", async () => {
      const result = await list();

      expect(lastNames(result)).toEqual(["Keller", "Muster", "Weber"]);
      expect(result.every((employee) => employee.organizationId === organizationId)).toBeTrue();
    });

    test("returns every employee without filters", async () => {
      const result = await list({ filters: undefined });

      expect(result).toHaveLength(3);
    });

    test("searches the last name, case insensitive", async () => {
      const result = await list({ filters: { search: "MUST" } });

      expect(lastNames(result)).toEqual(["Muster"]);
    });

    test("searches the first name", async () => {
      const result = await list({ filters: { search: "lea" } });

      expect(lastNames(result)).toEqual(["Weber"]);
    });

    test("searches the social insurance number", async () => {
      const result = await list({ filters: { search: "1234.56" } });

      expect(lastNames(result)).toEqual(["Keller"]);
    });

    test("returns an empty list when nothing matches", async () => {
      const result = await list({ filters: { search: "nobody" } });

      expect(result).toEqual([]);
    });

    test("applies the limit and the offset", async () => {
      const result = await list({ limit: 1, offset: 1 });

      expect(lastNames(result)).toEqual(["Muster"]);
    });

    test("returns the employees of another organization when asked for it", async () => {
      const result = await list({ organizationId: otherOrganizationId });

      expect(result.map(({ firstName }) => firstName)).toEqual(["Marc"]);
    });
  });

  describe("hasCertificateEmployeeWithoutSocialInsuranceNumber", () => {
    const createCertificate = async ({
      organizationId: id,
      employeeId,
    }: {
      organizationId: string;
      employeeId: string;
    }): Promise<string> => {
      const [row] = await db
        .insert(certificates)
        .values({ organizationId: id, employeeId, year: 2026 })
        .returning();
      assertNonNullish(row);
      return row.id;
    };

    const hasWithout = ({
      organizationId: id,
      salaryCertificateIds,
    }: {
      organizationId: string;
      salaryCertificateIds: [string, ...string[]];
    }) =>
      db.transaction((tx) =>
        hasCertificateEmployeeWithoutSocialInsuranceNumber({
          tx,
          organizationId: id,
          salaryCertificateIds,
        }),
      );

    test("returns true when an employee of the certificates has no social insurance number", async () => {
      const id = await createOrganization(db, TEST_USER_ID);

      const withNumber = await createCertificate({
        organizationId: id,
        employeeId: await createEmployee({
          organizationId: id,
          lastName: "Muster",
          firstName: "Hans",
          socialInsuranceNumber: "756.1234.5678.97",
        }),
      });
      const withoutNumber = await createCertificate({
        organizationId: id,
        employeeId: await createEmployee({
          organizationId: id,
          lastName: "Meier",
          firstName: "Anna",
        }),
      });

      const result = await hasWithout({
        organizationId: id,
        salaryCertificateIds: [withNumber, withoutNumber],
      });

      expect(result).toBeTrue();
    });

    test("returns false when only employees of certificates that are not selected have none", async () => {
      const id = await createOrganization(db, TEST_USER_ID);

      const selected = await createCertificate({
        organizationId: id,
        employeeId: await createEmployee({
          organizationId: id,
          lastName: "Muster",
          firstName: "Hans",
          socialInsuranceNumber: "756.1234.5678.97",
        }),
      });
      await createCertificate({
        organizationId: id,
        employeeId: await createEmployee({
          organizationId: id,
          lastName: "Meier",
          firstName: "Anna",
        }),
      });

      expect(
        await hasWithout({ organizationId: id, salaryCertificateIds: [selected] }),
      ).toBeFalse();
    });

    test("returns false for the employees of another organization", async () => {
      const id = await createOrganization(db, TEST_USER_ID);
      const otherId = await createOrganization(db, TEST_USER_ID);

      const certificate = await createCertificate({
        organizationId: otherId,
        employeeId: await createEmployee({
          organizationId: otherId,
          lastName: "Meier",
          firstName: "Anna",
        }),
      });

      expect(
        await hasWithout({ organizationId: id, salaryCertificateIds: [certificate] }),
      ).toBeFalse();
    });

    test("returns false for unknown certificates", async () => {
      const id = await createOrganization(db, TEST_USER_ID);

      expect(
        await hasWithout({ organizationId: id, salaryCertificateIds: [TEST_MISSING_ID] }),
      ).toBeFalse();
    });
  });
});
