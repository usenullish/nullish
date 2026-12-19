import { describe, expect, test } from "bun:test";
import { assertNonNullish } from "@usenullish/nullish-common";
import {
  CivilStatus,
  DbSchema,
  EmploymentAggregateContribution,
  LegalSex,
} from "@usenullish/nullish-schema/db";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import { OrganizationsReportsInsuranceDeclaration } from "../../../src/api/resources/_organizations+reports+insurance-declaration";
import { insertEmployment, ResourceTest, type TestUser, workingScheduleIdOf } from "./_test-utils";

const employees = DbSchema.Payroll.Employees.EmployeesSchema;
const aggregates = DbSchema.Payroll.EmploymentAggregates.EmploymentAggregatesSchema;

const ACCIDENT_INSURANCE = { year: "2026", insurance: "accident_insurance" };

describe("organization insurance declaration report", () => {
  const context = ResourceTest.init({ resource: OrganizationsReportsInsuranceDeclaration });

  const seed = async (): Promise<string> => {
    const { db, organizationId } = context;

    const [employee] = await db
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
    assertNonNullish(employee);

    const employmentId = await insertEmployment({
      db,
      organizationId,
      employeeId: employee.id,
      startOn: new Date("2026-03-01"),
      workingScheduleId: await workingScheduleIdOf({ db, organizationId }),
    });

    await db.insert(aggregates).values({
      organizationId,
      employmentId,
      year: 2026,
      afterRetirement: false,
      contribution: EmploymentAggregateContribution.OCCUPATIONAL_ACCIDENT_INSURANCE,
      code: "A1",
      base: 7000000n,
    });

    return employmentId;
  };

  const get = ({
    organizationId = context.organizationId,
    params = ACCIDENT_INSURANCE,
    user,
  }: {
    organizationId?: string;
    params?: Record<string, string>;
    user?: TestUser;
  }): Promise<Response> => {
    const query = new URLSearchParams({
      limit: "100",
      offset: "0",
      sort: "lastName",
      direction: "asc",
      ...params,
    });

    return context.request({
      path: `/organizations/${organizationId}/payroll/reports/insurance-declaration?${query}`,
      user,
    });
  };

  const parse = async (response: Response) => {
    expect(response.status).toBe(200);

    return ApiSchema.InsuranceDeclaration.GetInsuranceDeclarationResponseSchema.parse(
      await response.json(),
    );
  };

  test("answers 401 without a session", async () => {
    const response = await get({});

    expect(response.status).toBe(401);
  });

  test("returns the lines and the totals of the year", async () => {
    const employmentId = await seed();

    const { lines, totals } = await parse(await get({ user: context.owner }));

    expect(lines).toMatchObject([
      {
        employmentId,
        employee: { lastName: "Muster", bornOn: new Date("1990-01-01") },
        startOn: new Date("2026-03-01"),
        endOn: new Date("2026-12-31"),
        contribution: EmploymentAggregateContribution.OCCUPATIONAL_ACCIDENT_INSURANCE,
        code: "A1",
        base: 7000000n,
      },
    ]);
    expect(totals).toEqual([
      {
        contribution: EmploymentAggregateContribution.OCCUPATIONAL_ACCIDENT_INSURANCE,
        code: "A1",
        legalSex: LegalSex.FEMALE,
        employeesCount: 1,
        base: 7000000n,
      },
    ]);
  });

  test("returns nothing for a year without salaries", async () => {
    await seed();

    const declaration = await parse(
      await get({ params: { ...ACCIDENT_INSURANCE, year: "2025" }, user: context.owner }),
    );

    expect(declaration).toEqual({ lines: [], totals: [] });
  });

  test("returns nothing to a user outside the organization", async () => {
    await seed();

    const declaration = await parse(await get({ user: context.outsider }));

    expect(declaration).toEqual({ lines: [], totals: [] });
  });

  test("answers 400 without a year", async () => {
    const response = await get({
      params: { insurance: "accident_insurance" },
      user: context.owner,
    });

    expect(response.status).toBe(400);
  });

  test("answers 400 without an insurance", async () => {
    const response = await get({ params: { year: "2026" }, user: context.owner });

    expect(response.status).toBe(400);
  });

  test("answers 400 for an unknown insurance", async () => {
    const response = await get({
      params: { year: "2026", insurance: "social_security" },
      user: context.owner,
    });

    expect(response.status).toBe(400);
  });

  test("answers 400 for an invalid year", async () => {
    const response = await get({
      params: { ...ACCIDENT_INSURANCE, year: "abc" },
      user: context.owner,
    });

    expect(response.status).toBe(400);
  });

  test("returns the totals of the year on a page without lines", async () => {
    await seed();

    const { lines, totals } = await parse(
      await get({ params: { ...ACCIDENT_INSURANCE, offset: "100" }, user: context.owner }),
    );

    expect(lines).toEqual([]);
    expect(totals).toMatchObject([{ base: 7000000n }]);
  });

  test("answers 400 for a sort field the report does not have", async () => {
    const response = await get({
      params: { ...ACCIDENT_INSURANCE, sort: "unknown" },
      user: context.owner,
    });

    expect(response.status).toBe(400);
  });

  test("answers 400 for an invalid organization id", async () => {
    const response = await get({ organizationId: "not-a-uuid", user: context.owner });

    expect(response.status).toBe(400);
  });
});
