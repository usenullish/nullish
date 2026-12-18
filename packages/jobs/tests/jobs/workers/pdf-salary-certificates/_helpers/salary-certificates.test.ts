import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { eq } from "drizzle-orm";
import { assertNonNullish, type Nullable } from "@usenullish/nullish-common";
import { envDbUrl } from "@usenullish/nullish-env";
import { DbSchema, SalaryCertificateStatus } from "@usenullish/nullish-schema/db";
import {
  createContact,
  createEmployee,
  createEmployment,
  createOrganization,
  resetDb,
  seedUser,
} from "../../../../_test-utils";
import {
  getContact,
  listEmploymentEntryExits,
  listSalaryCertificateAttributes,
  listSalaryCertificates,
} from "../../../../../src/jobs/workers/pdf-salary-certificates/_helpers/salary-certificates";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const employees = DbSchema.Payroll.Employees.EmployeesSchema;
const certificates = DbSchema.Payroll.SalaryCertificates.SalaryCertificatesSchema;
const attributesTable = DbSchema.Payroll.SalaryCertificates.SalaryCertificateAttributesSchema;

describe("salary certificates helpers", () => {
  let organizationId: string;
  let employeeId: string;

  beforeAll(async () => {
    await resetDb({ db });
    await seedUser({ db });
  });

  afterAll(async () => {
    await resetDb({ db });
    await client.close();
  });

  beforeEach(async () => {
    organizationId = await createOrganization({ db, withAddress: false });
    employeeId = await createEmployee({ db, organizationId });
  });

  const createCertificate = async ({
    certificateEmployeeId = employeeId,
    certificateOrganizationId = organizationId,
    year = 2026,
  }: {
    certificateEmployeeId?: string;
    certificateOrganizationId?: string;
    year?: number;
  } = {}): Promise<string> => {
    const [row] = await db
      .insert(certificates)
      .values({
        organizationId: certificateOrganizationId,
        employeeId: certificateEmployeeId,
        year,
      })
      .returning();
    assertNonNullish(row);
    return row.id;
  };

  describe("getContact", () => {
    const get = (contactId: string) =>
      db.transaction((tx) => getContact({ tx, organizationId, contactId }));

    test("returns the contact of the id", async () => {
      const id = await createContact({ db, organizationId });
      await createContact({ db, organizationId });

      expect(await get(id)).toMatchObject({
        id,
        firstName: "Petra",
        lastName: "Meier",
        phone: "+41440000000",
      });
    });

    test("throws for an unknown id", async () => {
      await expect(get(crypto.randomUUID())).rejects.toThrow("was not found");
    });

    test("throws for a contact of another organization", async () => {
      const otherOrganizationId = await createOrganization({ db, withAddress: false });
      const id = await createContact({ db, organizationId: otherOrganizationId });

      await expect(get(id)).rejects.toThrow("was not found");
    });
  });

  describe("listSalaryCertificates", () => {
    const list = (employeeIds: [string, ...string[]]) =>
      db.transaction((tx) =>
        listSalaryCertificates({ tx, organizationId, year: 2026, employeeIds }),
      );

    test("returns the certificates of the employees", async () => {
      const otherEmployeeId = await createEmployee({ db, organizationId });
      const id = await createCertificate();
      const otherId = await createCertificate({ certificateEmployeeId: otherEmployeeId });

      const rows = await list([employeeId, otherEmployeeId]);

      expect(rows.map((row) => row.id).toSorted()).toEqual([id, otherId].toSorted());
    });

    test("returns a draft and an issued certificate", async () => {
      const issuedEmployeeId = await createEmployee({ db, organizationId });
      await db
        .update(employees)
        .set({ socialInsuranceNumber: "756.1234.5678.97" })
        .where(eq(employees.id, issuedEmployeeId));
      await createCertificate();
      const issuedId = await createCertificate({ certificateEmployeeId: issuedEmployeeId });
      await db
        .update(certificates)
        .set({ status: SalaryCertificateStatus.ISSUED })
        .where(eq(certificates.id, issuedId));

      const rows = await list([employeeId, issuedEmployeeId]);

      expect(rows.map(({ status }) => status).toSorted()).toEqual([
        SalaryCertificateStatus.DRAFT,
        SalaryCertificateStatus.ISSUED,
      ]);
    });

    test("ignores the certificates of the other employees", async () => {
      const otherEmployeeId = await createEmployee({ db, organizationId });
      const id = await createCertificate();
      await createCertificate({ certificateEmployeeId: otherEmployeeId });

      expect((await list([employeeId])).map((row) => row.id)).toEqual([id]);
    });

    test("ignores the certificates of another year", async () => {
      await createCertificate({ year: 2025 });

      expect(await list([employeeId])).toEqual([]);
    });

    test("ignores the certificates of another organization", async () => {
      const otherOrganizationId = await createOrganization({ db, withAddress: false });
      const otherEmployeeId = await createEmployee({ db, organizationId: otherOrganizationId });
      await createCertificate({
        certificateEmployeeId: otherEmployeeId,
        certificateOrganizationId: otherOrganizationId,
      });

      expect(await list([otherEmployeeId])).toEqual([]);
    });
  });

  describe("listSalaryCertificateAttributes", () => {
    test("returns the attributes of the certificates only", async () => {
      const otherEmployeeId = await createEmployee({ db, organizationId });
      const salaryCertificateId = await createCertificate();
      const otherId = await createCertificate({ certificateEmployeeId: otherEmployeeId });
      await db.insert(attributesTable).values([
        { organizationId, salaryCertificateId, remarks: "Part-time" },
        { organizationId, salaryCertificateId: otherId },
      ]);

      const rows = await db.transaction((tx) =>
        listSalaryCertificateAttributes({ tx, salaryCertificateIds: [salaryCertificateId] }),
      );

      expect(rows).toEqual([
        expect.objectContaining({ salaryCertificateId, remarks: "Part-time" }),
      ]);
    });
  });

  describe("listEmploymentEntryExits", () => {
    const list = (employeeIds: [string, ...string[]] = [employeeId]) =>
      db.transaction((tx) => listEmploymentEntryExits({ tx, year: 2026, employeeIds }));

    const employ = ({ startOn, endOn }: { startOn: string; endOn: Nullable<string> }) =>
      createEmployment({
        db,
        organizationId,
        employeeId,
        startOn: new Date(startOn),
        endOn: endOn === null ? null : new Date(endOn),
      });

    test.each([
      {
        name: "the whole year for an employment without end started before",
        startOn: "2020-05-01",
        endOn: null,
        entryOn: "2026-01-01",
        exitOn: "2026-12-31",
      },
      {
        name: "the whole year for an employment ending after",
        startOn: "2020-05-01",
        endOn: "2027-03-31",
        entryOn: "2026-01-01",
        exitOn: "2026-12-31",
      },
      {
        name: "the entry during the year",
        startOn: "2026-04-15",
        endOn: null,
        entryOn: "2026-04-15",
        exitOn: "2026-12-31",
      },
      {
        name: "the exit during the year",
        startOn: "2020-05-01",
        endOn: "2026-08-20",
        entryOn: "2026-01-01",
        exitOn: "2026-08-20",
      },
      {
        name: "the first day for an exit on it",
        startOn: "2020-05-01",
        endOn: "2026-01-01",
        entryOn: "2026-01-01",
        exitOn: "2026-01-01",
      },
      {
        name: "the last day for an entry on it",
        startOn: "2026-12-31",
        endOn: null,
        entryOn: "2026-12-31",
        exitOn: "2026-12-31",
      },
    ])("returns $name", async ({ startOn, endOn, entryOn, exitOn }) => {
      await employ({ startOn, endOn });

      expect(await list()).toEqual([
        { employeeId, entryOn: new Date(entryOn), exitOn: new Date(exitOn) },
      ]);
    });

    test("returns the first entry and the last exit of several employments", async () => {
      await employ({ startOn: "2026-02-01", endOn: "2026-04-30" });
      await employ({ startOn: "2026-09-01", endOn: "2026-11-30" });

      expect(await list()).toEqual([
        { employeeId, entryOn: new Date("2026-02-01"), exitOn: new Date("2026-11-30") },
      ]);
    });

    test.each([
      { name: "before", startOn: "2020-05-01", endOn: "2025-12-31" },
      { name: "after", startOn: "2027-01-01", endOn: null },
    ])("returns nothing for an employment $name the year", async ({ startOn, endOn }) => {
      await employ({ startOn, endOn });

      expect(await list()).toEqual([]);
    });

    test("returns one row per employee", async () => {
      const otherEmployeeId = await createEmployee({ db, organizationId });
      await employ({ startOn: "2026-04-01", endOn: null });
      await createEmployment({
        db,
        organizationId,
        employeeId: otherEmployeeId,
        startOn: new Date("2026-06-01"),
      });

      const rows = await list([employeeId, otherEmployeeId]);

      expect(new Map(rows.map((row) => [row.employeeId, row.entryOn]))).toEqual(
        new Map([
          [employeeId, new Date("2026-04-01")],
          [otherEmployeeId, new Date("2026-06-01")],
        ]),
      );
    });
  });
});
