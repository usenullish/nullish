import { countMany, selectMany, type SelectManyFilterArgs, type Tx } from "@usenullish/nullish-db";
import { DbSchema } from "@usenullish/nullish-schema/db";
import { type Records, RecordsSchema } from "@usenullish/nullish-schema/records";
import { type Composites, CompositesSchema } from "@usenullish/nullish-schema/composites";
import {
  isArrayAtLeastOne,
  isNullish,
  notEmptyString,
  type Option,
} from "@usenullish/nullish-common";
import { and, asc, eq, inArray, or, type SQL } from "drizzle-orm";
import { ilikeContains } from "../../_query/helpers";

type WageTypeSummary = Composites["WageTypeSummaries"]["Select"];
type FilterWageTypeSummaries = Composites["WageTypeSummaries"]["Filter"];

interface OrganizationWageTypesArgs {
  organizationId: Records["Payroll"]["WageTypes"]["Select"]["organizationId"];
  filters: Option<FilterWageTypeSummaries>;
}

const wageTypes = DbSchema.Payroll.WageTypes.WageTypesSchema;

const buildOrganizationWageTypesWhere = ({
  organizationId,
  filters,
}: OrganizationWageTypesArgs): Option<SQL> =>
  and(
    eq(wageTypes.organizationId, organizationId),
    isNullish(filters?.kind) ? undefined : eq(wageTypes.kind, filters.kind),
    notEmptyString(filters?.search)
      ? or(
          ilikeContains({ column: wageTypes.code, value: filters.search }),
          ilikeContains({ column: wageTypes.name, value: filters.search }),
        )
      : undefined,
  );

export const countWageTypeSummaries = async ({
  tx,
  ...args
}: { tx: Tx } & OrganizationWageTypesArgs): Promise<number> =>
  await countMany({ tx, table: wageTypes, where: buildOrganizationWageTypesWhere(args) });

export const listWageTypeSummaries = async ({
  tx,
  organizationId,
  filters,
  orderBy,
  pagination: { limit, offset },
}: {
  tx: Tx;
} & OrganizationWageTypesArgs &
  Required<SelectManyFilterArgs>): Promise<WageTypeSummary[]> => {
  const wageTypeContributions = DbSchema.Payroll.WageTypes.WageTypeContributionsSchema;
  const wageTypeRecurrences = DbSchema.Payroll.WageTypes.WageTypeRecurrencesSchema;
  const systemWageTypes = DbSchema.Payroll.SystemWageTypes.SystemWageTypesSchema;

  const rows = await tx
    .select({
      wageType: wageTypes,
      systemPurpose: systemWageTypes.purpose,
    })
    .from(wageTypes)
    .leftJoin(systemWageTypes, eq(systemWageTypes.wageTypeId, wageTypes.id))
    .where(buildOrganizationWageTypesWhere({ organizationId, filters }))
    .orderBy(...orderBy)
    .limit(limit)
    .offset(offset);

  const wageTypeIds = rows.map(({ wageType: { id } }) => id);

  const contributions = isArrayAtLeastOne(wageTypeIds)
    ? await selectMany({
        tx,
        table: wageTypeContributions,
        schema: RecordsSchema.Payroll.WageTypesSchema.SelectWageTypeContributionsSchema,
        where: inArray(wageTypeContributions.wageTypeId, wageTypeIds),
        orderBy: [asc(wageTypeContributions.contribution)],
      })
    : [];

  const recurrences = isArrayAtLeastOne(wageTypeIds)
    ? await selectMany({
        tx,
        table: wageTypeRecurrences,
        schema: RecordsSchema.Payroll.WageTypesSchema.SelectWageTypeRecurrencesSchema,
        where: inArray(wageTypeRecurrences.wageTypeId, wageTypeIds),
        orderBy: [asc(wageTypeRecurrences.recurrence)],
      })
    : [];

  return rows.map((row) =>
    CompositesSchema.WageTypeSummariesSchema.SelectWageTypeSummariesSchema.parse({
      ...row,
      contributions: contributions
        .filter(({ wageTypeId }) => wageTypeId === row.wageType.id)
        .map(({ contribution }) => contribution),
      recurrences: recurrences
        .filter(({ wageTypeId }) => wageTypeId === row.wageType.id)
        .map(({ recurrence }) => recurrence),
    }),
  );
};
