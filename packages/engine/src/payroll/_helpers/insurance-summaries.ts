import { assertArrayAtLeastOne, isNullish, type Option } from "@usenullish/nullish-common";
import { selectMany, type SelectManyFilterArgs, type Tx } from "@usenullish/nullish-db";
import { DbSchema } from "@usenullish/nullish-schema/db";
import { type Records, RecordsSchema } from "@usenullish/nullish-schema/records";
import { type Composites, CompositesSchema } from "@usenullish/nullish-schema/composites";
import {
  and,
  eq,
  exists,
  getTableColumns,
  gte,
  inArray,
  isNull,
  lte,
  not,
  or,
  type SQL,
} from "drizzle-orm";
import { buildEmployeesWhere } from "./employees";

type Employment = Records["Payroll"]["Employments"]["Select"];
type InsuranceSummary = Composites["InsuranceSummaries"]["Select"];
type FilterInsuranceSummaries = Composites["InsuranceSummaries"]["Filter"];
type EmploymentWithEmployee = Pick<InsuranceSummary, "employment" | "employee">;

const employmentsTable = DbSchema.Payroll.Employments.EmploymentsSchema;
const employeesTable = DbSchema.Payroll.Employees.EmployeesSchema;
const employmentContributionsTable =
  DbSchema.Payroll.EmploymentContributions.EmploymentContributionsSchema;
const individualContributionAmountsTable =
  DbSchema.Payroll.IndividualContributionAmounts.IndividualContributionAmountsSchema;

const isInsuredIn = ({
  tx,
  contribution,
}: {
  tx: Tx;
  contribution: NonNullable<FilterInsuranceSummaries["insuredIn"]>;
}): SQL =>
  exists(
    tx
      .select({ id: employmentContributionsTable.id })
      .from(employmentContributionsTable)
      .where(
        and(
          eq(employmentContributionsTable.employmentId, employmentsTable.id),
          eq(employmentContributionsTable.contribution, contribution),
        ),
      ),
  );

const buildInsuranceSummariesWhere = ({
  tx,
  filters: { validOn, insuredIn, notInsuredIn, ...employeesFilters },
}: {
  tx: Tx;
  filters: FilterInsuranceSummaries;
}): Option<SQL> =>
  and(
    buildEmployeesWhere(employeesFilters),
    isNullish(validOn)
      ? undefined
      : and(
          lte(employmentsTable.startOn, validOn),
          or(isNull(employmentsTable.endOn), gte(employmentsTable.endOn, validOn)),
        ),
    isNullish(insuredIn) ? undefined : isInsuredIn({ tx, contribution: insuredIn }),
    isNullish(notInsuredIn) ? undefined : not(isInsuredIn({ tx, contribution: notInsuredIn })),
  );

const listContributions = async ({
  tx,
  employmentIds,
}: {
  tx: Tx;
  employmentIds: [Employment["id"], ...Employment["id"][]];
}) =>
  await selectMany({
    tx,
    table: employmentContributionsTable,
    schema: RecordsSchema.Payroll.EmploymentContributionsSchema.SelectEmploymentContributionsSchema,
    where: inArray(employmentContributionsTable.employmentId, employmentIds),
  });

const listAmounts = async ({
  tx,
  employmentIds,
  validOn,
}: {
  tx: Tx;
  employmentIds: [Employment["id"], ...Employment["id"][]];
  validOn: FilterInsuranceSummaries["validOn"];
}) =>
  await selectMany({
    tx,
    table: individualContributionAmountsTable,
    schema:
      RecordsSchema.Payroll.IndividualContributionAmountsSchema
        .SelectIndividualContributionAmountsSchema,
    where: and(
      inArray(individualContributionAmountsTable.employmentId, employmentIds),
      isNullish(validOn)
        ? undefined
        : and(
            lte(individualContributionAmountsTable.startOn, validOn),
            or(
              isNull(individualContributionAmountsTable.endOn),
              gte(individualContributionAmountsTable.endOn, validOn),
            ),
          ),
    ),
  });

export const listEmployments = async ({
  tx,
  organizationId,
  filters,
  pagination,
  orderBy,
}: {
  tx: Tx;
  organizationId: Employment["organizationId"];
  filters: Option<FilterInsuranceSummaries>;
} & Required<SelectManyFilterArgs>): Promise<EmploymentWithEmployee[]> =>
  await tx
    .select({
      employment: getTableColumns(employmentsTable),
      employee: getTableColumns(employeesTable),
    })
    .from(employmentsTable)
    .innerJoin(employeesTable, eq(employeesTable.id, employmentsTable.employeeId))
    .where(
      and(
        eq(employmentsTable.organizationId, organizationId),
        isNullish(filters) ? undefined : buildInsuranceSummariesWhere({ tx, filters }),
      ),
    )
    .orderBy(...orderBy)
    .limit(pagination.limit)
    .offset(pagination.offset);

export const loadInsuranceSummaries = async ({
  tx,
  employments,
  validOn,
}: {
  tx: Tx;
  employments: [EmploymentWithEmployee, ...EmploymentWithEmployee[]];
  validOn: FilterInsuranceSummaries["validOn"];
}): Promise<InsuranceSummary[]> => {
  const employmentIds = employments.map(({ employment: { id } }) => id);
  assertArrayAtLeastOne(employmentIds);

  const contributions = await listContributions({ tx, employmentIds });
  const amounts = await listAmounts({ tx, employmentIds, validOn });

  return employments.map((employment) =>
    CompositesSchema.InsuranceSummariesSchema.SelectInsuranceSummariesSchema.parse({
      ...employment,
      contributions: contributions.filter(
        ({ employmentId }) => employmentId === employment.employment.id,
      ),
      amounts: amounts.filter(({ employmentId }) => employmentId === employment.employment.id),
    }),
  );
};
