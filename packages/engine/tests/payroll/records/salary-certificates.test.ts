import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { assertNonNullish } from "@usenullish/nullish-common";
import { envDbUrl } from "@usenullish/nullish-env";
import {
  CivilStatus,
  DbSchema,
  LegalSex,
  SalaryCertificateStatus,
} from "@usenullish/nullish-schema/db";
import {
  DbCollectionSalaryCertificates,
  DbSalaryCertificates,
} from "../../../src/payroll/records/salary-certificates";
import { EngineError } from "../../../src/errors";
import {
  createOrganization,
  resetDb,
  seedUsers,
  TEST_MISSING_ID,
  TEST_OTHER_USER_ID,
  TEST_USER_ID,
} from "../../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const employees = DbSchema.Payroll.Employees.EmployeesSchema;
const certificates = DbSchema.Payroll.SalaryCertificates.SalaryCertificatesSchema;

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

describe("payroll/records/salary-certificates", () => {
  let orgId: string;
  let employeeId: string;
  let otherEmployeeId: string;
  let certificateId: string;

  const store = (userId = TEST_USER_ID) => DbSalaryCertificates.create({ db, userId });

  const list = async ({
    foreignKeyId = employeeId,
    userId = TEST_USER_ID,
  }: {
    foreignKeyId?: string;
    userId?: string;
  } = {}) => {
    const result = await DbCollectionSalaryCertificates.create({ db, userId, foreignKeyId }).list({
      pagination: { limit: 100, offset: 0 },
      sort: { field: "year", direction: "asc" },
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
    otherEmployeeId = await createEmployee(orgId);

    const [row] = await db
      .insert(certificates)
      .values({ organizationId: orgId, employeeId, year: 2026 })
      .returning();
    assertNonNullish(row);
    certificateId = row.id;

    await db
      .insert(certificates)
      .values({ organizationId: orgId, employeeId: otherEmployeeId, year: 2026 });
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  describe("find", () => {
    test("returns the certificate", async () => {
      const result = await store().find({ pKey: certificateId });

      expect(result.status === "success" && result.result?.id).toBe(certificateId);
    });

    test("returns undefined to a user outside the organization", async () => {
      const result = await store(TEST_OTHER_USER_ID).find({ pKey: certificateId });

      expect(result.status === "success" && result.result).toBeUndefined();
    });

    test("returns undefined when nothing matches", async () => {
      const result = await store().find({ pKey: TEST_MISSING_ID });

      expect(result.status === "success" && result.result).toBeUndefined();
    });
  });

  describe("update", () => {
    test("returns an EngineError and keeps the certificate", async () => {
      const result = await store().update({
        pKey: certificateId,
        values: { version: 1, status: SalaryCertificateStatus.ISSUED },
      });

      if (result.status === "success") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.err).toBeInstanceOf(EngineError);

      const found = await store().find({ pKey: certificateId });

      expect(found.status === "success" && found.result?.status).toBe(
        SalaryCertificateStatus.DRAFT,
      );
    });
  });

  describe("list", () => {
    test("returns the certificates of the employee only", async () => {
      expect((await list()).map(({ id }) => id)).toEqual([certificateId]);
    });

    test("returns nothing to a user outside the organization", async () => {
      expect(await list({ userId: TEST_OTHER_USER_ID })).toEqual([]);
    });
  });

  describe("insert", () => {
    test("returns an EngineError and adds no certificate", async () => {
      const result = await DbCollectionSalaryCertificates.create({
        db,
        userId: TEST_USER_ID,
        foreignKeyId: employeeId,
      }).insert({ values: { year: 2025 } });

      if (result.status === "success") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.err).toBeInstanceOf(EngineError);
      expect((await list()).map(({ id }) => id)).toEqual([certificateId]);
    });
  });
});
