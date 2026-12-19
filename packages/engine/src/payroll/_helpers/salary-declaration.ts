import type { Tx } from "@usenullish/nullish-db";
import {
  assertNonNullish,
  firstDayOfYearFromYear,
  lastDayOfYearFromYear,
} from "@usenullish/nullish-common";
import {
  castCurrencyValue,
  DbSchema,
  DbView,
  EmploymentAggregateContribution,
  type QueryArgs,
} from "@usenullish/nullish-schema/db";
import type { Records } from "@usenullish/nullish-schema/records";
import { type Reports, ReportsSchema } from "@usenullish/nullish-schema/reports";
import { and, asc, desc, eq, sql } from "drizzle-orm";

type EmploymentAggregate = Records["Payroll"]["EmploymentAggregates"]["Select"];
type SalaryDeclarationLine = Reports["SalaryDeclaration"]["Result"]["lines"][number];
type SalaryDeclarationTotals = Reports["SalaryDeclaration"]["Result"]["totals"];
type SalaryDeclarationSortField = Reports["SalaryDeclaration"]["SortField"];

type SalaryDeclarationArgs = { tx: Tx } & Pick<EmploymentAggregate, "organizationId" | "year">;

const aggregatesTable = DbSchema.Payroll.EmploymentAggregates.EmploymentAggregatesSchema;
const employmentsTable = DbSchema.Payroll.Employments.EmploymentsSchema;
const employeesTable = DbSchema.Payroll.Employees.EmployeesSchema;
const employeeAgesView = DbView.Payroll.EmployeeAges.EmployeeAgesView;

const sortColumns = {
  lastName: employeesTable.lastName,
  firstName: employeesTable.firstName,
  socialInsuranceNumber: employeesTable.socialInsuranceNumber,
  bornOn: employeesTable.bornOn,
  base: aggregatesTable.base,
} satisfies Record<SalaryDeclarationSortField, unknown>;

const earliest = (dates: [Date, ...Date[]]): Date =>
  new Date(Math.min(...dates.map((date) => date.getTime())));

const latest = (dates: [Date, ...Date[]]): Date =>
  new Date(Math.max(...dates.map((date) => date.getTime())));

// The month the employee retires is still before the retirement
const lineDates = ({
  employment: { startOn, endOn },
  retiresOn,
  year,
  afterRetirement,
}: {
  employment: Pick<Records["Payroll"]["Employments"]["Select"], "startOn" | "endOn">;
  retiresOn: Date;
} & Pick<EmploymentAggregate, "year" | "afterRetirement">): Pick<
  SalaryDeclarationLine,
  "startOn" | "endOn"
> => {
  const firstDay = latest([startOn, firstDayOfYearFromYear(year)]);
  const lastDay = earliest([endOn ?? lastDayOfYearFromYear(year), lastDayOfYearFromYear(year)]);

  const retirementYear = retiresOn.getUTCFullYear();
  const nextMonth = retiresOn.getUTCMonth() + 1;

  return afterRetirement
    ? {
        startOn: latest([firstDay, new Date(Date.UTC(retirementYear, nextMonth, 1))]),
        endOn: lastDay,
      }
    : {
        startOn: firstDay,
        endOn: earliest([lastDay, new Date(Date.UTC(retirementYear, nextMonth, 0))]),
      };
};

export const listSalaryDeclarationLines = async ({
  tx,
  organizationId,
  year,
  pagination: { limit, offset },
  sort: { field, direction: sortDirection },
}: SalaryDeclarationArgs & QueryArgs<SalaryDeclarationSortField>): Promise<
  SalaryDeclarationLine[]
> => {
  const direction = sortDirection === "asc" ? asc : desc;

  const rows = await tx
    .select({
      employmentId: aggregatesTable.employmentId,
      employee: {
        id: employeesTable.id,
        socialInsuranceNumber: employeesTable.socialInsuranceNumber,
        lastName: employeesTable.lastName,
        firstName: employeesTable.firstName,
        bornOn: employeesTable.bornOn,
      },
      employment: { startOn: employmentsTable.startOn, endOn: employmentsTable.endOn },
      retiresOn: employeeAgesView.retiresOn,
      afterRetirement: aggregatesTable.afterRetirement,
      base: aggregatesTable.base,
    })
    .from(aggregatesTable)
    .innerJoin(employmentsTable, eq(employmentsTable.id, aggregatesTable.employmentId))
    .innerJoin(employeesTable, eq(employeesTable.id, employmentsTable.employeeId))
    .innerJoin(employeeAgesView, eq(employeeAgesView.employeeId, employeesTable.id))
    .where(
      and(
        eq(aggregatesTable.organizationId, organizationId),
        eq(aggregatesTable.year, year),
        eq(aggregatesTable.contribution, EmploymentAggregateContribution.SOCIAL_SECURITY),
      ),
    )
    .orderBy(
      direction(sortColumns[field]),
      asc(employeesTable.lastName),
      asc(employeesTable.firstName),
      asc(employeesTable.id),
      asc(employmentsTable.startOn),
      asc(aggregatesTable.afterRetirement),
      asc(aggregatesTable.id),
    )
    .limit(limit)
    .offset(offset);

  return rows.map(({ employment, retiresOn, ...row }) => {
    assertNonNullish(retiresOn, `Retirement date of the employee ${row.employee.id} not found`);

    return ReportsSchema.SalaryDeclarationSchema.SalaryDeclarationLineSchema.parse({
      ...row,
      ...lineDates({ employment, retiresOn, year, afterRetirement: row.afterRetirement }),
    });
  });
};

export const totalSalaryDeclaration = async ({
  tx,
  organizationId,
  year,
}: SalaryDeclarationArgs): Promise<SalaryDeclarationTotals> => {
  const sumBase = (contribution: EmploymentAggregate["contribution"]) =>
    sql`COALESCE(SUM(${aggregatesTable.base}) FILTER (WHERE ${eq(aggregatesTable.contribution, contribution)}), 0)`;

  const socialSecurity = sumBase(EmploymentAggregateContribution.SOCIAL_SECURITY);
  const unemploymentInsurance = sumBase(EmploymentAggregateContribution.UNEMPLOYMENT_INSURANCE);
  const familyAllowance = sumBase(EmploymentAggregateContribution.FAMILY_ALLOWANCE);

  // No ALV is due after the retirement, whatever the salary
  const socialSecurityAfterRetirement = sql`COALESCE(SUM(${aggregatesTable.base}) FILTER (WHERE ${and(
    eq(aggregatesTable.contribution, EmploymentAggregateContribution.SOCIAL_SECURITY),
    eq(aggregatesTable.afterRetirement, true),
  )}), 0)`;

  const [totals] = await tx
    .select({
      socialSecurity: castCurrencyValue(socialSecurity),
      unemploymentInsurance: castCurrencyValue(unemploymentInsurance),
      unemploymentInsuranceAboveMax: castCurrencyValue(
        sql`${socialSecurity} - ${socialSecurityAfterRetirement} - ${unemploymentInsurance}`,
      ),
      familyAllowance: castCurrencyValue(familyAllowance),
    })
    .from(aggregatesTable)
    .where(and(eq(aggregatesTable.organizationId, organizationId), eq(aggregatesTable.year, year)));

  return ReportsSchema.SalaryDeclarationSchema.SalaryDeclarationTotalsSchema.parse(totals);
};
