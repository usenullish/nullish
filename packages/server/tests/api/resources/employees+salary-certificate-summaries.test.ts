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
import { SalaryCertificateSummariesHandlers } from "../../../src/api/resources/_employees+salary-certificate-summaries";
import { ResourceTest } from "./_test-utils";

const LIST_QUERY = "limit=100&offset=0&sort=year&direction=desc";

const employees = DbSchema.Payroll.Employees.EmployeesSchema;
const certificates = DbSchema.Payroll.SalaryCertificates.SalaryCertificatesSchema;
const attributes = DbSchema.Payroll.SalaryCertificates.SalaryCertificateAttributesSchema;

describe("employee salary certificate summaries", () => {
  const context = ResourceTest.init({ resource: SalaryCertificateSummariesHandlers });

  const path = ({ employeeId, query = LIST_QUERY }: { employeeId: string; query?: string }) =>
    `/payroll/employees/${employeeId}/salary-certificate-summaries?${query}`;

  const { GetSalaryCertificateSummariesResponseSchema: schema } =
    ApiSchema.SalaryCertificateSummaries;

  const createEmployee = async (): Promise<string> => {
    const [row] = await context.db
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
      })
      .returning();
    assertNonNullish(row);
    return row.id;
  };

  const createCertificate = async ({
    employeeId,
    year,
  }: {
    employeeId: string;
    year: number;
  }): Promise<string> => {
    const [row] = await context.db
      .insert(certificates)
      .values({ organizationId: context.organizationId, employeeId, year })
      .returning();
    assertNonNullish(row);
    return row.id;
  };

  test("answers 401 without a session", async () => {
    const response = await context.request({ path: path({ employeeId: await createEmployee() }) });

    expect(response.status).toBe(401);
  });

  test("lists the certificates of the employee with their attributes, decoded", async () => {
    const employeeId = await createEmployee();
    const previousId = await createCertificate({ employeeId, year: 2025 });
    const currentId = await createCertificate({ employeeId, year: 2026 });
    await context.db.insert(attributes).values({
      organizationId: context.organizationId,
      salaryCertificateId: currentId,
      markers: [SalaryCertificateMarker.CANTEEN_MEALS],
      remarks: "Part-time",
    });
    await createCertificate({ employeeId: await createEmployee(), year: 2026 });

    const response = await context.request({ path: path({ employeeId }), user: context.owner });

    expect(response.status).toBe(200);

    const { data } = schema.parse(await response.json());

    expect(data.map(({ certificate: { id } }) => id)).toEqual([currentId, previousId]);

    const [current, previous] = data;

    expect(current?.certificate.status).toBe(SalaryCertificateStatus.DRAFT);
    expect(current?.certificate.createdAt).toBeInstanceOf(Date);
    expect(current?.attributes?.markers).toEqual([SalaryCertificateMarker.CANTEEN_MEALS]);
    expect(current?.attributes?.remarks).toBe("Part-time");
    expect(current?.attributes?.updatedAt).toBeInstanceOf(Date);
    expect(previous?.attributes).toBeNull();
  });

  test("lists nothing for an employee without certificates", async () => {
    const response = await context.request({
      path: path({ employeeId: await createEmployee() }),
      user: context.owner,
    });

    expect(response.status).toBe(200);

    const { data } = schema.parse(await response.json());

    expect(data).toEqual([]);
  });

  test("lists nothing to a user outside the organization", async () => {
    const employeeId = await createEmployee();
    await createCertificate({ employeeId, year: 2026 });

    const response = await context.request({ path: path({ employeeId }), user: context.outsider });

    expect(response.status).toBe(200);

    const { data } = schema.parse(await response.json());

    expect(data).toEqual([]);
  });

  test("answers 400 for an unknown sort field", async () => {
    const response = await context.request({
      path: path({
        employeeId: await createEmployee(),
        query: "limit=100&offset=0&sort=unknown&direction=asc",
      }),
      user: context.owner,
    });

    expect(response.status).toBe(400);
  });

  test("answers 400 without the list query", async () => {
    const response = await context.request({
      path: path({ employeeId: await createEmployee(), query: "" }),
      user: context.owner,
    });

    expect(response.status).toBe(400);
  });

  test("answers 400 for an invalid employee id", async () => {
    const response = await context.request({
      path: path({ employeeId: "not-a-uuid" }),
      user: context.owner,
    });

    expect(response.status).toBe(400);
  });
});
