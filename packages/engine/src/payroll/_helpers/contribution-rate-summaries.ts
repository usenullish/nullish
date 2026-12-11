import type { SelectManyFilterArgs, Tx } from "@usenullish/nullish-db";
import { DbSchema } from "@usenullish/nullish-schema/db";
import { type Records, RecordsSchema } from "@usenullish/nullish-schema/records";
import { type Composites, ContributionRateType } from "@usenullish/nullish-schema/composites";
import { isNullish, type Nullable, type Option } from "@usenullish/nullish-common";
import { and, eq, gte, isNull, or, sql, type SQL } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";

type ContributionRateSummary = Composites["ContributionRateSummaries"]["Select"];
type FilterContributionRateSummaries = Composites["ContributionRateSummaries"]["Filter"];

type StatutoryContributionRate = Records["Payroll"]["StatutoryContributionRates"]["Select"];
type OrganizationContributionRate = Records["Payroll"]["OrganizationContributionRates"]["Select"];
type Contribution =
  | StatutoryContributionRate["contribution"]
  | OrganizationContributionRate["contribution"];

const filtersWhere = ({
  contributionColumn,
  endOnColumn,
  filters,
}: {
  contributionColumn: AnyPgColumn;
  endOnColumn: AnyPgColumn;
  filters: Option<FilterContributionRateSummaries>;
}): SQL | undefined =>
  and(
    isNullish(filters?.contribution)
      ? undefined
      : sql`${contributionColumn}::text = ${filters.contribution}`,
    isNullish(filters?.validFrom)
      ? undefined
      : or(isNull(endOnColumn), gte(endOnColumn, filters.validFrom)),
  );

export const listContributionRateSummaries = async ({
  tx,
  organizationId,
  filters,
  orderBy,
  pagination: { limit, offset },
}: {
  tx: Tx;
  organizationId: Records["Core"]["Organizations"]["Select"]["id"];
  filters: Option<FilterContributionRateSummaries>;
} & Required<SelectManyFilterArgs>): Promise<ContributionRateSummary[]> => {
  const organizationRates =
    DbSchema.Payroll.OrganizationContributionRates.OrganizationContributionRatesSchema;
  const statutoryRates =
    DbSchema.Payroll.StatutoryContributionRates.StatutoryContributionRatesSchema;

  const organizationSelect = tx
    .select({
      type: sql<ContributionRateType>`${ContributionRateType.ORGANIZATION}::text`.as("type"),
      id: organizationRates.id,
      organizationId: sql<
        Nullable<OrganizationContributionRate["organizationId"]>
      >`${organizationRates.organizationId}`,
      contribution: sql<Contribution>`${organizationRates.contribution}::text`,
      code: sql<OrganizationContributionRate["code"]>`${organizationRates.code}`,
      legalSex: sql<OrganizationContributionRate["legalSex"]>`${organizationRates.legalSex}::text`,
      payer: organizationRates.payer,
      rate: organizationRates.rate,
      annualMinSalary: organizationRates.annualMinSalary,
      annualMaxSalary: organizationRates.annualMaxSalary,
      retireeAnnualExemption: sql<StatutoryContributionRate["retireeAnnualExemption"]>`NULL::bigint`
        .mapWith(statutoryRates.retireeAnnualExemption)
        .as("retiree_annual_exemption"),
      smallSalaryAnnualLimit: sql<StatutoryContributionRate["smallSalaryAnnualLimit"]>`NULL::bigint`
        .mapWith(statutoryRates.smallSalaryAnnualLimit)
        .as("small_salary_annual_limit"),
      startOn: organizationRates.startOn,
      endOn: organizationRates.endOn,
      createdAt: sql<
        Nullable<OrganizationContributionRate["createdAt"]>
      >`${organizationRates.createdAt}`.mapWith(organizationRates.createdAt),
      updatedAt: sql<
        Nullable<OrganizationContributionRate["updatedAt"]>
      >`${organizationRates.updatedAt}`.mapWith(organizationRates.updatedAt),
      version: sql<
        Nullable<OrganizationContributionRate["version"]>
      >`${organizationRates.version}`.mapWith(organizationRates.version),
    })
    .from(organizationRates)
    .where(
      and(
        eq(organizationRates.organizationId, organizationId),
        filtersWhere({
          contributionColumn: organizationRates.contribution,
          endOnColumn: organizationRates.endOn,
          filters,
        }),
      ),
    );

  const statutorySelect = tx
    .select({
      type: sql<ContributionRateType>`${ContributionRateType.STATUTORY}::text`.as("type"),
      id: statutoryRates.id,
      organizationId: sql<Nullable<OrganizationContributionRate["organizationId"]>>`NULL`.as(
        "organization_id",
      ),
      contribution: sql<Contribution>`${statutoryRates.contribution}::text`.as("contribution"),
      code: sql<OrganizationContributionRate["code"]>`NULL`.as("code"),
      legalSex: sql<OrganizationContributionRate["legalSex"]>`NULL`.as("legal_sex"),
      payer: statutoryRates.payer,
      rate: statutoryRates.rate,
      annualMinSalary: sql<OrganizationContributionRate["annualMinSalary"]>`NULL`.as(
        "annual_min_salary",
      ),
      annualMaxSalary: statutoryRates.annualMaxSalary,
      retireeAnnualExemption: statutoryRates.retireeAnnualExemption,
      smallSalaryAnnualLimit: statutoryRates.smallSalaryAnnualLimit,
      startOn: statutoryRates.startOn,
      endOn: statutoryRates.endOn,
      createdAt: sql<Nullable<OrganizationContributionRate["createdAt"]>>`NULL`.as("created_at"),
      updatedAt: sql<Nullable<OrganizationContributionRate["updatedAt"]>>`NULL`.as("updated_at"),
      version: sql<Nullable<OrganizationContributionRate["version"]>>`NULL`.as("version"),
    })
    .from(statutoryRates)
    .where(
      filtersWhere({
        contributionColumn: statutoryRates.contribution,
        endOnColumn: statutoryRates.endOn,
        filters,
      }),
    );

  const rows = await organizationSelect
    .unionAll(statutorySelect)
    .orderBy(...orderBy)
    .limit(limit)
    .offset(offset);

  return rows.map(toContributionRateSummary);
};

const toContributionRateSummary = ({
  type,
  organizationId,
  code,
  legalSex,
  annualMinSalary,
  retireeAnnualExemption,
  smallSalaryAnnualLimit,
  createdAt,
  updatedAt,
  version,
  ...rate
}: {
  type: ContributionRateType;
  organizationId: Nullable<OrganizationContributionRate["organizationId"]>;
  code: OrganizationContributionRate["code"];
  legalSex: OrganizationContributionRate["legalSex"];
  annualMinSalary: OrganizationContributionRate["annualMinSalary"];
  createdAt: Nullable<OrganizationContributionRate["createdAt"]>;
  updatedAt: Nullable<OrganizationContributionRate["updatedAt"]>;
  version: Nullable<OrganizationContributionRate["version"]>;
} & Omit<StatutoryContributionRate, "contribution"> & {
    contribution: Contribution;
  }): ContributionRateSummary =>
  type === ContributionRateType.STATUTORY
    ? {
        type,
        rate: RecordsSchema.Payroll.ContributionRatesSchema.SelectStatutoryContributionRatesSchema.parse(
          { ...rate, retireeAnnualExemption, smallSalaryAnnualLimit },
        ),
      }
    : {
        type,
        rate: RecordsSchema.Payroll.ContributionRatesSchema.SelectOrganizationContributionRatesSchema.parse(
          {
            ...rate,
            organizationId,
            code,
            legalSex,
            annualMinSalary,
            createdAt,
            updatedAt,
            version,
          },
        ),
      };
