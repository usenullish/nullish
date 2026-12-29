import { countMany, type SelectManyFilterArgs, type Tx } from "@usenullish/nullish-db";
import { castText, DbSchema } from "@usenullish/nullish-schema/db";
import { type Records, RecordsSchema } from "@usenullish/nullish-schema/records";
import { type Composites, ContributionRateType } from "@usenullish/nullish-schema/composites";
import { isNullish, type Nullable, type Option } from "@usenullish/nullish-common";
import { and, eq, gte, isNull, or, sql, type SQL } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";

type ContributionRateSummary = Composites["ContributionRateSummaries"]["Select"];
type FilterContributionRateSummaries = Composites["ContributionRateSummaries"]["Filter"];

type StatutoryContributionRate = Records["Payroll"]["StatutoryContributionRates"]["Select"];
type OrganizationContributionRate = Records["Payroll"]["OrganizationContributionRates"]["Select"];
type StatutoryAdminCostRate = Records["Payroll"]["StatutoryAdminCostRates"]["Select"];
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
    isNullish(filters?.endsFrom)
      ? undefined
      : or(isNull(endOnColumn), gte(endOnColumn, filters.endsFrom)),
  );

interface ContributionRatesArgs {
  organizationId: Records["Core"]["Organizations"]["Select"]["id"];
  filters: Option<FilterContributionRateSummaries>;
}

const organizationRates =
  DbSchema.Payroll.OrganizationContributionRates.OrganizationContributionRatesSchema;
const statutoryRates = DbSchema.Payroll.StatutoryContributionRates.StatutoryContributionRatesSchema;
const adminCostRates = DbSchema.Payroll.StatutoryAdminCostRates.StatutoryAdminCostRatesSchema;

const organizationRatesWhere = ({
  organizationId,
  filters,
}: ContributionRatesArgs): SQL | undefined =>
  and(
    eq(organizationRates.organizationId, organizationId),
    filtersWhere({
      contributionColumn: organizationRates.contribution,
      endOnColumn: organizationRates.endOn,
      filters,
    }),
  );

const statutoryRatesWhere = ({
  filters,
}: Pick<ContributionRatesArgs, "filters">): SQL | undefined =>
  filtersWhere({
    contributionColumn: statutoryRates.contribution,
    endOnColumn: statutoryRates.endOn,
    filters,
  });

const adminCostRatesWhere = ({ organizationId, filters }: ContributionRatesArgs): SQL | undefined =>
  and(
    eq(adminCostRates.organizationId, organizationId),
    filtersWhere({
      contributionColumn: adminCostRates.contribution,
      endOnColumn: adminCostRates.endOn,
      filters,
    }),
  );

export const countContributionRateSummaries = async ({
  tx,
  organizationId,
  filters,
}: { tx: Tx } & ContributionRatesArgs): Promise<number> => {
  const organizationTotal = await countMany({
    tx,
    table: organizationRates,
    where: organizationRatesWhere({ organizationId, filters }),
  });
  const statutoryTotal = await countMany({
    tx,
    table: statutoryRates,
    where: statutoryRatesWhere({ filters }),
  });
  const adminCostTotal = await countMany({
    tx,
    table: adminCostRates,
    where: adminCostRatesWhere({ organizationId, filters }),
  });

  return organizationTotal + statutoryTotal + adminCostTotal;
};

export const listContributionRateSummaries = async ({
  tx,
  organizationId,
  filters,
  orderBy,
  pagination: { limit, offset },
}: {
  tx: Tx;
} & ContributionRatesArgs &
  Required<SelectManyFilterArgs>): Promise<ContributionRateSummary[]> => {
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
      payer: castText<StatutoryContributionRate["payer"]>(organizationRates.payer).as("payer"),
      rate: organizationRates.rate,
      currency: sql<Nullable<StatutoryContributionRate["currency"]>>`NULL::text`.as("currency"),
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
    .where(organizationRatesWhere({ organizationId, filters }));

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
      payer: castText<StatutoryContributionRate["payer"]>(statutoryRates.payer).as("payer"),
      rate: statutoryRates.rate,
      currency: sql<Nullable<StatutoryContributionRate["currency"]>>`${statutoryRates.currency}`.as(
        "currency",
      ),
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
    .where(statutoryRatesWhere({ filters }));

  const adminCostSelect = tx
    .select({
      type: sql<ContributionRateType>`${ContributionRateType.ADMIN_COST}::text`.as("type"),
      id: adminCostRates.id,
      organizationId: sql<
        Nullable<OrganizationContributionRate["organizationId"]>
      >`${adminCostRates.organizationId}`.as("organization_id"),
      contribution: sql<Contribution>`${adminCostRates.contribution}::text`.as("contribution"),
      code: sql<OrganizationContributionRate["code"]>`NULL`.as("code"),
      legalSex: sql<OrganizationContributionRate["legalSex"]>`NULL`.as("legal_sex"),
      payer: castText<StatutoryContributionRate["payer"]>(adminCostRates.payer).as("payer"),
      rate: adminCostRates.rate,
      currency: sql<Nullable<StatutoryContributionRate["currency"]>>`NULL`.as("currency"),
      annualMinSalary: sql<OrganizationContributionRate["annualMinSalary"]>`NULL`.as(
        "annual_min_salary",
      ),
      annualMaxSalary: sql<OrganizationContributionRate["annualMaxSalary"]>`NULL`.as(
        "annual_max_salary",
      ),
      retireeAnnualExemption: sql<StatutoryContributionRate["retireeAnnualExemption"]>`NULL`.as(
        "retiree_annual_exemption",
      ),
      smallSalaryAnnualLimit: sql<StatutoryContributionRate["smallSalaryAnnualLimit"]>`NULL`.as(
        "small_salary_annual_limit",
      ),
      startOn: adminCostRates.startOn,
      endOn: adminCostRates.endOn,
      createdAt: sql<Nullable<StatutoryAdminCostRate["createdAt"]>>`${adminCostRates.createdAt}`.as(
        "created_at",
      ),
      updatedAt: sql<Nullable<StatutoryAdminCostRate["updatedAt"]>>`${adminCostRates.updatedAt}`.as(
        "updated_at",
      ),
      version: sql<Nullable<StatutoryAdminCostRate["version"]>>`${adminCostRates.version}`.as(
        "version",
      ),
    })
    .from(adminCostRates)
    .where(adminCostRatesWhere({ organizationId, filters }));

  const rows = await organizationSelect
    .unionAll(statutorySelect)
    .unionAll(adminCostSelect)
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
  currency,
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
  currency: Nullable<StatutoryContributionRate["currency"]>;
  annualMinSalary: OrganizationContributionRate["annualMinSalary"];
  createdAt: Nullable<OrganizationContributionRate["createdAt"]>;
  updatedAt: Nullable<OrganizationContributionRate["updatedAt"]>;
  version: Nullable<OrganizationContributionRate["version"]>;
} & Omit<StatutoryContributionRate, "contribution" | "currency"> & {
    contribution: Contribution;
  }): ContributionRateSummary => {
  switch (type) {
    case ContributionRateType.STATUTORY: {
      return {
        type,
        rate: RecordsSchema.Payroll.ContributionRatesSchema.SelectStatutoryContributionRatesSchema.parse(
          { ...rate, currency, retireeAnnualExemption, smallSalaryAnnualLimit },
        ),
      };
    }
    case ContributionRateType.ADMIN_COST: {
      return {
        type,
        rate: RecordsSchema.Payroll.StatutoryAdminCostRatesSchema.SelectStatutoryAdminCostRatesSchema.parse(
          { ...rate, organizationId, createdAt, updatedAt, version },
        ),
      };
    }
    case ContributionRateType.ORGANIZATION: {
      return {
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
    }
  }
};
