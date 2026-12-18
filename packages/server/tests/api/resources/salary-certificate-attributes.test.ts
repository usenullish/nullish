import { describe, expect, test } from "bun:test";
import { assertNonNullish } from "@usenullish/nullish-common";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import {
  CivilStatus,
  DbSchema,
  LegalSex,
  SalaryCertificateMarker,
  SalaryCertificateStatus,
} from "@usenullish/nullish-schema/db";
import { eq } from "drizzle-orm";
import { SalaryCertificateAttributesHandlers } from "../../../src/api/resources/_salary-certificate-attributes";
import { ResourceTest } from "./_test-utils";

const employees = DbSchema.Payroll.Employees.EmployeesSchema;
const certificates = DbSchema.Payroll.SalaryCertificates.SalaryCertificatesSchema;
const attributesTable = DbSchema.Payroll.SalaryCertificates.SalaryCertificateAttributesSchema;

const rootPath = "/payroll/salary-certificate-attributes";

describe("salary certificate attributes", () => {
  const context = ResourceTest.init({ resource: SalaryCertificateAttributesHandlers });

  const seed = async (): Promise<{ id: string; certificateId: string }> => {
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
        socialInsuranceNumber: "756.1234.5678.97",
      })
      .returning();
    assertNonNullish(employee);

    const [certificate] = await context.db
      .insert(certificates)
      .values({ organizationId: context.organizationId, employeeId: employee.id, year: 2026 })
      .returning();
    assertNonNullish(certificate);

    const [row] = await context.db
      .insert(attributesTable)
      .values({ organizationId: context.organizationId, salaryCertificateId: certificate.id })
      .returning();
    assertNonNullish(row);
    return { id: row.id, certificateId: certificate.id };
  };

  const read = async (id: string) => {
    const [row] = await context.db.select().from(attributesTable).where(eq(attributesTable.id, id));
    return row;
  };

  const issue = (certificateId: string) =>
    context.db
      .update(certificates)
      .set({ status: SalaryCertificateStatus.ISSUED })
      .where(eq(certificates.id, certificateId));

  describe("get", () => {
    test("answers 401 without a session", async () => {
      const { id } = await seed();

      const response = await context.request({ path: `${rootPath}/${id}` });

      expect(response.status).toBe(401);
    });

    test("returns the attributes", async () => {
      const { id, certificateId } = await seed();

      const response = await context.request({ path: `${rootPath}/${id}`, user: context.owner });

      expect(response.status).toBe(200);

      const { attributes } =
        ApiSchema.SalaryCertificateAttributes.GetSalaryCertificateAttributesResponseSchema.parse(
          await response.json(),
        );

      expect(attributes?.id).toBe(id);
      expect(attributes?.salaryCertificateId).toBe(certificateId);
      expect(attributes?.markers).toEqual([]);
      expect(attributes?.createdAt).toBeInstanceOf(Date);
    });

    test("answers 404 to a user outside the organization", async () => {
      const { id } = await seed();

      const response = await context.request({
        path: `${rootPath}/${id}`,
        user: context.outsider,
      });

      expect(response.status).toBe(404);
    });

    test("answers 400 for an invalid id", async () => {
      const response = await context.request({
        path: `${rootPath}/not-a-uuid`,
        user: context.owner,
      });

      expect(response.status).toBe(400);
    });
  });

  describe("update", () => {
    test("answers 401 without a session", async () => {
      const { id } = await seed();
      const row = await read(id);
      assertNonNullish(row);

      const response = await context.request({
        path: `${rootPath}/${id}`,
        method: "PATCH",
        body: { version: row.version, markers: [SalaryCertificateMarker.FREE_TRANSPORT] },
      });

      expect(response.status).toBe(401);
      expect((await read(id))?.markers).toEqual([]);
    });

    test("changes the boxes and bumps the version", async () => {
      const { id } = await seed();
      const row = await read(id);
      assertNonNullish(row);

      const response = await context.request({
        path: `${rootPath}/${id}`,
        method: "PATCH",
        user: context.owner,
        body: {
          version: row.version,
          markers: [
            SalaryCertificateMarker.FREE_TRANSPORT,
            SalaryCertificateMarker.CANTEEN_MEALS,
            SalaryCertificateMarker.STANDARD_EXPENSES,
          ],
          otherBenefits: "Staff discount",
          remarks: "Part-time",
        },
      });

      expect(response.status).toBe(200);

      const { attributes } =
        ApiSchema.SalaryCertificateAttributes.UpdateSalaryCertificateAttributesResponseSchema.parse(
          await response.json(),
        );

      expect(attributes).toMatchObject({
        markers: [
          SalaryCertificateMarker.FREE_TRANSPORT,
          SalaryCertificateMarker.CANTEEN_MEALS,
          SalaryCertificateMarker.STANDARD_EXPENSES,
        ],
        otherBenefits: "Staff discount",
        remarks: "Part-time",
        version: row.version + 1,
      });
    });

    test("answers 400 for remarks longer than two lines", async () => {
      const { id } = await seed();
      const row = await read(id);
      assertNonNullish(row);

      const response = await context.request({
        path: `${rootPath}/${id}`,
        method: "PATCH",
        user: context.owner,
        body: { version: row.version, remarks: "x".repeat(181) },
      });

      expect(response.status).toBe(400);
      expect((await read(id))?.remarks).toBeNull();
    });

    test("answers 400 for other benefits longer than two lines", async () => {
      const { id } = await seed();
      const row = await read(id);
      assertNonNullish(row);

      const response = await context.request({
        path: `${rootPath}/${id}`,
        method: "PATCH",
        user: context.owner,
        body: { version: row.version, otherBenefits: "x".repeat(151) },
      });

      expect(response.status).toBe(400);
      expect((await read(id))?.otherBenefits).toBeNull();
    });

    test("refuses a user outside the organization", async () => {
      const { id } = await seed();
      const row = await read(id);
      assertNonNullish(row);

      const response = await context.request({
        path: `${rootPath}/${id}`,
        method: "PATCH",
        user: context.outsider,
        body: { version: row.version, markers: [SalaryCertificateMarker.FREE_TRANSPORT] },
      });

      expect(response.ok).toBeFalse();
      expect(context.consoleError).toHaveBeenCalled();
      expect((await read(id))?.markers).toEqual([]);
    });

    test("refuses the attributes of an issued certificate", async () => {
      const { id, certificateId } = await seed();
      const row = await read(id);
      assertNonNullish(row);
      await issue(certificateId);

      const response = await context.request({
        path: `${rootPath}/${id}`,
        method: "PATCH",
        user: context.owner,
        body: { version: row.version, markers: [SalaryCertificateMarker.FREE_TRANSPORT] },
      });

      expect(response.ok).toBeFalse();
      expect(context.consoleError).toHaveBeenCalled();
      expect((await read(id))?.markers).toEqual([]);
    });
  });
});
