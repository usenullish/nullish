import type { Nullable } from "@usenullish/nullish-common";
import { sql, type SQLWrapper } from "drizzle-orm";
import type { AnyPgColumn, QueryBuilder } from "drizzle-orm/pg-core";
import {
  PayslipContributionPayer,
  PayslipContributionType,
  PayslipLineContributionType,
} from "../../constants/contributions";
import { PayrollSchema, PayslipLinesSchema } from "../../schemas";
import { castText } from "../../_sql";
import { noAmountMethod, noBase, noRate, userBelongsToValidOrg } from "./_payslip";
import { PayslipContributionsView } from "./payslip-contributions";

type Line = typeof PayslipLinesSchema.$inferSelect;

const lineContributionType = (type: PayslipLineContributionType) =>
  castText<PayslipLineContributionType>(type).as("type");

const contributionType = (column: SQLWrapper) =>
  castText<Nullable<PayslipContributionType>>(column).as("contribution_type");
const noContributionType = () =>
  castText<Nullable<PayslipContributionType>>(sql`NULL`).as("contribution_type");

const wageTypeId = (column: AnyPgColumn) =>
  sql<Nullable<Line["wageTypeId"]>>`${column}`
    .mapWith(PayslipLinesSchema.wageTypeId)
    .as("wage_type_id");
const noWageTypeId = () =>
  sql<Nullable<Line["wageTypeId"]>>`NULL::uuid`
    .mapWith(PayslipLinesSchema.wageTypeId)
    .as("wage_type_id");

const quantity = (column: AnyPgColumn) =>
  sql<Nullable<Line["quantity"]>>`${column}`.mapWith(PayslipLinesSchema.quantity).as("quantity");
const noQuantity = () =>
  sql<Nullable<Line["quantity"]>>`NULL::numeric`
    .mapWith(PayslipLinesSchema.quantity)
    .as("quantity");

const unitPrice = (column: AnyPgColumn) =>
  sql<Nullable<Line["unitPrice"]>>`${column}`
    .mapWith(PayslipLinesSchema.unitPrice)
    .as("unit_price");
const noUnitPrice = () =>
  sql<Nullable<Line["unitPrice"]>>`NULL::numeric`
    .mapWith(PayslipLinesSchema.unitPrice)
    .as("unit_price");

const contribution = (column: SQLWrapper) => castText<Nullable<string>>(column).as("contribution");
const noContribution = () => castText<Nullable<string>>(sql`NULL`).as("contribution");

const payer = (column: SQLWrapper) =>
  sql<Nullable<PayslipContributionPayer>>`${column}`.as("payer");
const noPayer = () =>
  sql<Nullable<PayslipContributionPayer>>`NULL::payroll.payslip_contribution_payer`.as("payer");

const linesSelect = (qb: QueryBuilder) =>
  qb
    .select({
      type: lineContributionType(PayslipLineContributionType.LINE),
      id: PayslipLinesSchema.id,
      organizationId: PayslipLinesSchema.organizationId,
      payslipId: PayslipLinesSchema.payslipId,
      wageTypeId: wageTypeId(PayslipLinesSchema.wageTypeId),
      quantity: quantity(PayslipLinesSchema.quantity),
      unitPrice: unitPrice(PayslipLinesSchema.unitPrice),
      contributionType: noContributionType(),
      contribution: noContribution(),
      payer: noPayer(),
      amountMethod: noAmountMethod(),
      rate: noRate(),
      base: noBase(),
      amount: PayslipLinesSchema.amount,
      createdAt: PayslipLinesSchema.createdAt,
      updatedAt: PayslipLinesSchema.updatedAt,
      version: PayslipLinesSchema.version,
    })
    .from(PayslipLinesSchema)
    .where(userBelongsToValidOrg(PayslipLinesSchema.organizationId));

const contributionsSelect = (qb: QueryBuilder) =>
  qb
    .select({
      type: lineContributionType(PayslipLineContributionType.CONTRIBUTION),
      id: PayslipContributionsView.id,
      organizationId: PayslipContributionsView.organizationId,
      payslipId: PayslipContributionsView.payslipId,
      wageTypeId: noWageTypeId(),
      quantity: noQuantity(),
      unitPrice: noUnitPrice(),
      contributionType: contributionType(PayslipContributionsView.type),
      contribution: contribution(PayslipContributionsView.contribution),
      payer: payer(PayslipContributionsView.payer),
      amountMethod: PayslipContributionsView.amountMethod,
      rate: PayslipContributionsView.rate,
      base: PayslipContributionsView.base,
      amount: PayslipContributionsView.amount,
      createdAt: PayslipContributionsView.createdAt,
      updatedAt: PayslipContributionsView.updatedAt,
      version: PayslipContributionsView.version,
    })
    .from(PayslipContributionsView);

export const PayslipLinesContributionsView = PayrollSchema.view("payslip_lines_contributions")
  .with({ securityBarrier: true })
  .as((qb) => linesSelect(qb).unionAll(contributionsSelect(qb)));
