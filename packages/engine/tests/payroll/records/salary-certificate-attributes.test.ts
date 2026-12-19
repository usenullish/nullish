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
import { assertNonNullish } from "@usenullish/nullish-common";
import { envDbUrl } from "@usenullish/nullish-env";
import {
  CivilStatus,
  DbSchema,
  LegalSex,
  SalaryCertificateMarker,
} from "@usenullish/nullish-schema/db";
import {
  DbCollectionSalaryCertificateAttributes,
  DbSalaryCertificateAttributes,
} from "../../../src/payroll/records/salary-certificate-attributes";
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
const attributesTable = DbSchema.Payroll.SalaryCertificates.SalaryCertificateAttributesSchema;

describe("payroll/records/salary-certificate-attributes", () => {
  let orgId: string;

  const store = (userId = TEST_USER_ID) => DbSalaryCertificateAttributes.create({ db, userId });

  const createAttributes = async () => {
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
      })
      .returning();
    assertNonNullish(employee);

    const [certificate] = await db
      .insert(certificates)
      .values({ organizationId: orgId, employeeId: employee.id, year: 2026 })
      .returning();
    assertNonNullish(certificate);

    const [row] = await db
      .insert(attributesTable)
      .values({ organizationId: orgId, salaryCertificateId: certificate.id })
      .returning();
    assertNonNullish(row);
    return row;
  };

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

  describe("find", () => {
    test("returns the attributes", async () => {
      const attributes = await createAttributes();

      const result = await store().find({ pKey: attributes.id });

      expect(result.status === "success" && result.result?.id).toBe(attributes.id);
    });

    test("returns undefined to a user outside the organization", async () => {
      const attributes = await createAttributes();

      const result = await store(TEST_OTHER_USER_ID).find({ pKey: attributes.id });

      expect(result.status === "success" && result.result).toBeUndefined();
    });

    test("returns undefined when nothing matches", async () => {
      const result = await store().find({ pKey: TEST_MISSING_ID });

      expect(result.status === "success" && result.result).toBeUndefined();
    });
  });

  describe("list", () => {
    const list = ({
      userId = TEST_USER_ID,
      foreignKeyId = orgId,
    }: { userId?: string; foreignKeyId?: string } = {}) =>
      DbCollectionSalaryCertificateAttributes.create({ db, userId, foreignKeyId }).list({
        pagination: { limit: 100, offset: 0 },
        sort: { field: "createdAt", direction: "asc" },
      });

    test("returns the attributes of the organization", async () => {
      const { id } = await createAttributes();

      const result = await list();

      if (result.status === "error") {
        throw result.err;
      }

      expect(result.result.data.map(({ id }) => id)).toContain(id);
    });

    test("returns none of the attributes of another organization", async () => {
      await createAttributes();

      const result = await list({ foreignKeyId: await createOrganization(db, TEST_USER_ID) });

      expect(result).toEqual({ status: "success", result: { data: [] } });
    });

    test("returns nothing to a user outside the organization", async () => {
      await createAttributes();

      const result = await list({ userId: TEST_OTHER_USER_ID });

      expect(result).toEqual({ status: "success", result: { data: [] } });
    });
  });

  describe("insert", () => {
    test("is not supported", async () => {
      const result = await DbCollectionSalaryCertificateAttributes.create({
        db,
        userId: TEST_USER_ID,
        foreignKeyId: orgId,
      }).insert({ values: { remarks: "Part-time" } });

      if (result.status === "success") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.err).toBeInstanceOf(EngineError);
    });
  });

  describe("update", () => {
    test("updates the boxes and bumps the version", async () => {
      const attributes = await createAttributes();

      const result = await store().update({
        pKey: attributes.id,
        values: {
          version: attributes.version,
          markers: [
            SalaryCertificateMarker.FREE_TRANSPORT,
            SalaryCertificateMarker.CANTEEN_MEALS,
            SalaryCertificateMarker.STANDARD_EXPENSES,
          ],
          otherBenefits: "Staff discount",
          remarks: "Part-time",
        },
      });

      if (result.status === "error") {
        throw result.err;
      }

      expect(result.result).toMatchObject({
        markers: [
          SalaryCertificateMarker.FREE_TRANSPORT,
          SalaryCertificateMarker.CANTEEN_MEALS,
          SalaryCertificateMarker.STANDARD_EXPENSES,
        ],
        otherBenefits: "Staff discount",
        remarks: "Part-time",
        version: attributes.version + 1,
      });
    });

    describe("errors", () => {
      let consoleErrorSpy: ReturnType<typeof spyOn>;

      beforeEach(() => {
        consoleErrorSpy = spyOn(console, "error").mockImplementation(() => {});
      });

      afterEach(() => {
        consoleErrorSpy.mockRestore();
      });

      test("returns an error on a stale version", async () => {
        const attributes = await createAttributes();

        const result = await store().update({
          pKey: attributes.id,
          values: { version: attributes.version + 1, remarks: "Part-time" },
        });

        expect(result.status).toBe("error");
      });

      test("returns an error to a user outside the organization", async () => {
        const attributes = await createAttributes();

        const result = await store(TEST_OTHER_USER_ID).update({
          pKey: attributes.id,
          values: { version: attributes.version, remarks: "Part-time" },
        });

        expect(result.status).toBe("error");
      });
    });
  });
});
