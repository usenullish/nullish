import type { Tx } from "@usenullish/nullish-db";
import {
  castCurrencyValue,
  DbSchema,
  OrganizationContribution,
  type QueryArgs,
} from "@usenullish/nullish-schema/db";
import type { Records } from "@usenullish/nullish-schema/records";
import {
  DeclarationInsurance,
  type Reports,
  ReportsSchema,
} from "@usenullish/nullish-schema/reports";
import { and, asc, countDistinct, desc, eq, inArray, ne, sum } from "drizzle-orm";
import { employmentDatesInYear } from "./_declaration";

type InsuranceDeclarationLine = Reports["InsuranceDeclaration"]["Result"]["lines"][number];
type InsuranceDeclarationTotal = Reports["InsuranceDeclaration"]["Result"]["totals"][number];
type InsuranceDeclarationSortField = Reports["InsuranceDeclaration"]["SortField"];

type InsuranceDeclarationArgs = { tx: Tx } & Reports["InsuranceDeclaration"]["Args"] &
  Pick<Records["Payroll"]["EmploymentAggregates"]["Select"], "organizationId">;

const INSURANCE_CONTRIBUTIONS: Record<
  Reports["InsuranceDeclaration"]["Args"]["insurance"],
  OrganizationContribution[]
> = {
  [DeclarationInsurance.ACCIDENT_INSURANCE]: [
    OrganizationContribution.OCCUPATIONAL_ACCIDENT_INSURANCE,
    OrganizationContribution.NON_OCCUPATIONAL_ACCIDENT_INSURANCE,
  ],
  [DeclarationInsurance.SUPPLEMENTARY_ACCIDENT_INSURANCE]: [
    OrganizationContribution.SUPPLEMENTARY_ACCIDENT_INSURANCE,
  ],
  [DeclarationInsurance.SICKNESS_INSURANCE]: [OrganizationContribution.SICKNESS_INSURANCE],
};

const aggregatesTable = DbSchema.Payroll.EmploymentAggregates.EmploymentAggregatesSchema;
const employmentsTable = DbSchema.Payroll.Employments.EmploymentsSchema;
const employeesTable = DbSchema.Payroll.Employees.EmployeesSchema;

const sumBase = () => castCurrencyValue(sum(aggregatesTable.base));

const where = ({ organizationId, year, insurance }: Omit<InsuranceDeclarationArgs, "tx">) =>
  and(
    eq(aggregatesTable.organizationId, organizationId),
    eq(aggregatesTable.year, year),
    inArray(aggregatesTable.contribution, INSURANCE_CONTRIBUTIONS[insurance]),
    ne(aggregatesTable.base, 0n),
  );

export const listInsuranceDeclarationLines = async ({
  tx,
  pagination: { limit, offset },
  sort: { field, direction: sortDirection },
  ...args
}: InsuranceDeclarationArgs & QueryArgs<InsuranceDeclarationSortField>): Promise<
  InsuranceDeclarationLine[]
> => {
  const direction = sortDirection === "asc" ? asc : desc;

  const base = sumBase();

  const sortColumns = {
    lastName: employeesTable.lastName,
    firstName: employeesTable.firstName,
    socialInsuranceNumber: employeesTable.socialInsuranceNumber,
    bornOn: employeesTable.bornOn,
    base,
  } satisfies Record<InsuranceDeclarationSortField, unknown>;

  const rows = await tx
    .select({
      employmentId: employmentsTable.id,
      employee: {
        id: employeesTable.id,
        socialInsuranceNumber: employeesTable.socialInsuranceNumber,
        lastName: employeesTable.lastName,
        firstName: employeesTable.firstName,
        bornOn: employeesTable.bornOn,
      },
      employment: { startOn: employmentsTable.startOn, endOn: employmentsTable.endOn },
      contribution: aggregatesTable.contribution,
      code: aggregatesTable.code,
      base,
    })
    .from(aggregatesTable)
    .innerJoin(employmentsTable, eq(employmentsTable.id, aggregatesTable.employmentId))
    .innerJoin(employeesTable, eq(employeesTable.id, employmentsTable.employeeId))
    .where(where(args))
    .groupBy(
      employmentsTable.id,
      employeesTable.id,
      aggregatesTable.contribution,
      aggregatesTable.code,
    )
    .orderBy(
      direction(sortColumns[field]),
      asc(employeesTable.lastName),
      asc(employeesTable.firstName),
      asc(employeesTable.id),
      asc(employmentsTable.startOn),
      asc(employmentsTable.id),
      asc(aggregatesTable.contribution),
      asc(aggregatesTable.code),
    )
    .limit(limit)
    .offset(offset);

  return rows.map(({ employment, ...row }) =>
    ReportsSchema.InsuranceDeclarationSchema.InsuranceDeclarationLineSchema.parse({
      ...row,
      ...employmentDatesInYear({ employment, year: args.year }),
    }),
  );
};

export const totalInsuranceDeclaration = async ({
  tx,
  ...args
}: InsuranceDeclarationArgs): Promise<InsuranceDeclarationTotal[]> => {
  const rows = await tx
    .select({
      contribution: aggregatesTable.contribution,
      code: aggregatesTable.code,
      legalSex: employeesTable.legalSex,
      employeesCount: countDistinct(employeesTable.id),
      base: sumBase(),
    })
    .from(aggregatesTable)
    .innerJoin(employmentsTable, eq(employmentsTable.id, aggregatesTable.employmentId))
    .innerJoin(employeesTable, eq(employeesTable.id, employmentsTable.employeeId))
    .where(where(args))
    .groupBy(aggregatesTable.contribution, aggregatesTable.code, employeesTable.legalSex)
    .orderBy(
      asc(aggregatesTable.contribution),
      asc(aggregatesTable.code),
      asc(employeesTable.legalSex),
    );

  return rows.map((row) =>
    ReportsSchema.InsuranceDeclarationSchema.InsuranceDeclarationTotalSchema.parse(row),
  );
};
