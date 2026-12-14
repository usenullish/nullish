import type { Nullable } from "@usenullish/nullish-common";
import { and, eq, sql } from "drizzle-orm";
import type { AnyPgColumn, QueryBuilder } from "drizzle-orm/pg-core";
import { ContributionAmountMethod, PayslipContributionType } from "../../constants/contributions";
import {
  IndividualContributionAmountsSchema,
  OrganizationContributionRatesSchema,
  PayrollSchema,
  PayslipIndividualContributionsSchema,
  PayslipOrganizationContributionsSchema,
  PayslipStatutoryAdminCostsSchema,
  PayslipStatutoryContributionsSchema,
  StatutoryAdminCostRatesSchema,
  StatutoryContributionRatesSchema,
} from "../../schemas";
import { orgSubscriptionIsValid, userBelongsToOrg } from "../../schemas/_policies";
import { castText } from "../../_sql";

const contributionType = (type: PayslipContributionType) =>
  castText<PayslipContributionType>(type).as("type");

const contribution = (column: AnyPgColumn) => castText(column).as("contribution");

const amountMethod = (column: AnyPgColumn) =>
  castText<Nullable<ContributionAmountMethod>>(column).as("amount_method");
const noAmountMethod = () =>
  castText<Nullable<ContributionAmountMethod>>(sql`NULL`).as("amount_method");

type Rate = (typeof StatutoryContributionRatesSchema.$inferSelect)["rate"];
type Base = (typeof PayslipStatutoryContributionsSchema.$inferSelect)["base"];

const rate = (column: AnyPgColumn) =>
  sql<Nullable<Rate>>`${column}`.mapWith(StatutoryContributionRatesSchema.rate).as("rate");
const noRate = () =>
  sql<Nullable<Rate>>`NULL::numeric`.mapWith(StatutoryContributionRatesSchema.rate).as("rate");

const base = (column: AnyPgColumn) =>
  sql<Nullable<Base>>`${column}`.mapWith(PayslipStatutoryContributionsSchema.base).as("base");
const noBase = () =>
  sql<Nullable<Base>>`NULL::numeric`.mapWith(PayslipStatutoryContributionsSchema.base).as("base");

const userBelongsToValidOrg = (organizationId: AnyPgColumn) =>
  and(userBelongsToOrg({ organizationId }), orgSubscriptionIsValid({ organizationId }));

const statutorySelect = (qb: QueryBuilder) =>
  qb
    .select({
      type: contributionType(PayslipContributionType.STATUTORY),
      id: PayslipStatutoryContributionsSchema.id,
      organizationId: PayslipStatutoryContributionsSchema.organizationId,
      payslipId: PayslipStatutoryContributionsSchema.payslipId,
      contribution: contribution(StatutoryContributionRatesSchema.contribution),
      payer: PayslipStatutoryContributionsSchema.payer,
      amountMethod: noAmountMethod(),
      rate: rate(StatutoryContributionRatesSchema.rate),
      base: base(PayslipStatutoryContributionsSchema.base),
      amount: PayslipStatutoryContributionsSchema.amount,
      createdAt: PayslipStatutoryContributionsSchema.createdAt,
      updatedAt: PayslipStatutoryContributionsSchema.updatedAt,
      version: PayslipStatutoryContributionsSchema.version,
    })
    .from(PayslipStatutoryContributionsSchema)
    .innerJoin(
      StatutoryContributionRatesSchema,
      eq(
        StatutoryContributionRatesSchema.id,
        PayslipStatutoryContributionsSchema.statutoryContributionRateId,
      ),
    )
    .where(userBelongsToValidOrg(PayslipStatutoryContributionsSchema.organizationId));

const organizationSelect = (qb: QueryBuilder) =>
  qb
    .select({
      type: contributionType(PayslipContributionType.ORGANIZATION),
      id: PayslipOrganizationContributionsSchema.id,
      organizationId: PayslipOrganizationContributionsSchema.organizationId,
      payslipId: PayslipOrganizationContributionsSchema.payslipId,
      contribution: contribution(OrganizationContributionRatesSchema.contribution),
      payer: PayslipOrganizationContributionsSchema.payer,
      amountMethod: noAmountMethod(),
      rate: rate(OrganizationContributionRatesSchema.rate),
      base: base(PayslipOrganizationContributionsSchema.base),
      amount: PayslipOrganizationContributionsSchema.amount,
      createdAt: PayslipOrganizationContributionsSchema.createdAt,
      updatedAt: PayslipOrganizationContributionsSchema.updatedAt,
      version: PayslipOrganizationContributionsSchema.version,
    })
    .from(PayslipOrganizationContributionsSchema)
    .innerJoin(
      OrganizationContributionRatesSchema,
      eq(
        OrganizationContributionRatesSchema.id,
        PayslipOrganizationContributionsSchema.organizationContributionRateId,
      ),
    )
    .where(userBelongsToValidOrg(PayslipOrganizationContributionsSchema.organizationId));

const individualSelect = (qb: QueryBuilder) =>
  qb
    .select({
      type: contributionType(PayslipContributionType.INDIVIDUAL),
      id: PayslipIndividualContributionsSchema.id,
      organizationId: PayslipIndividualContributionsSchema.organizationId,
      payslipId: PayslipIndividualContributionsSchema.payslipId,
      contribution: contribution(IndividualContributionAmountsSchema.contribution),
      payer: PayslipIndividualContributionsSchema.payer,
      amountMethod: amountMethod(PayslipIndividualContributionsSchema.amountMethod),
      rate: noRate(),
      base: noBase(),
      amount: PayslipIndividualContributionsSchema.amount,
      createdAt: PayslipIndividualContributionsSchema.createdAt,
      updatedAt: PayslipIndividualContributionsSchema.updatedAt,
      version: PayslipIndividualContributionsSchema.version,
    })
    .from(PayslipIndividualContributionsSchema)
    .innerJoin(
      IndividualContributionAmountsSchema,
      eq(
        IndividualContributionAmountsSchema.id,
        PayslipIndividualContributionsSchema.individualContributionAmountId,
      ),
    )
    .where(userBelongsToValidOrg(PayslipIndividualContributionsSchema.organizationId));

const adminCostSelect = (qb: QueryBuilder) =>
  qb
    .select({
      type: contributionType(PayslipContributionType.ADMIN_COST),
      id: PayslipStatutoryAdminCostsSchema.id,
      organizationId: PayslipStatutoryAdminCostsSchema.organizationId,
      payslipId: PayslipStatutoryAdminCostsSchema.payslipId,
      contribution: contribution(StatutoryAdminCostRatesSchema.contribution),
      payer: PayslipStatutoryAdminCostsSchema.payer,
      amountMethod: noAmountMethod(),
      rate: rate(StatutoryAdminCostRatesSchema.rate),
      base: base(PayslipStatutoryAdminCostsSchema.base),
      amount: PayslipStatutoryAdminCostsSchema.amount,
      createdAt: PayslipStatutoryAdminCostsSchema.createdAt,
      updatedAt: PayslipStatutoryAdminCostsSchema.updatedAt,
      version: PayslipStatutoryAdminCostsSchema.version,
    })
    .from(PayslipStatutoryAdminCostsSchema)
    .innerJoin(
      StatutoryAdminCostRatesSchema,
      eq(
        StatutoryAdminCostRatesSchema.id,
        PayslipStatutoryAdminCostsSchema.statutoryAdminCostRateId,
      ),
    )
    .where(userBelongsToValidOrg(PayslipStatutoryAdminCostsSchema.organizationId));

// The contributions of each payslip from the four tables, with their contribution and rate
export const PayslipContributionsView = PayrollSchema.view("payslip_contributions")
  .with({ securityBarrier: true })
  .as((qb) =>
    statutorySelect(qb)
      .unionAll(organizationSelect(qb))
      .unionAll(individualSelect(qb))
      .unionAll(adminCostSelect(qb)),
  );
