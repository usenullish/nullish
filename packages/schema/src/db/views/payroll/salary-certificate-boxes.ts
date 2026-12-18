import { and, eq, inArray, isNotNull, ne, sql, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import {
  PayslipContributionPayer,
  PayslipContributionType,
  PayslipLineContributionType,
} from "../../constants/contributions";
import { PayslipStatus } from "../../constants/payslips";
import { WageTypeKind } from "../../constants/wage-types";
import { SYSTEM_WAGE_TYPE_CONTRIBUTIONS } from "../../constants/wage-types-system";
import {
  AccountingSettingsSchema,
  CurrenciesSchema,
  EmploymentsSchema,
  PayrollSchema,
  PayslipsSchema,
  SalaryCertificatesSchema,
  SystemWageTypesSchema,
  WageTypesSchema,
} from "../../schemas";
import { castCurrencyValue, convertToBaseCurrency } from "../../_sql";
import { userBelongsToValidOrg } from "./_payslip";
import { PayslipLinesContributionsView } from "./payslip-lines-contributions";

type WageType = typeof WageTypesSchema.$inferSelect;

const BaseCurrenciesSchema = alias(CurrenciesSchema, "base_currencies");

const isEmployeeContribution = and(
  eq(PayslipLinesContributionsView.type, PayslipLineContributionType.CONTRIBUTION),
  eq(PayslipLinesContributionsView.payer, PayslipContributionPayer.EMPLOYEE),
  // An admin cost charged to the employee is not a contribution of box 9, only the AHV/IV/EO, ALV
  // and NBUV are (ESTV FAQ zum Lohnausweis)
  ne(PayslipLinesContributionsView.contributionType, PayslipContributionType.ADMIN_COST),
);

const contributionPurpose = sql`case ${PayslipLinesContributionsView.contribution} ${sql.join(
  Object.entries(SYSTEM_WAGE_TYPE_CONTRIBUTIONS).map(
    ([contribution, purpose]) =>
      sql`when ${contribution} then ${purpose}::payroll.system_wage_type_purpose`,
  ),
  sql` `,
)} end`;

// An earning adds to its box, a deduction subtracts from it, e.g. box 9 is negative
const signedAmount = (): SQL =>
  sql`case when ${WageTypesSchema.kind} = ${WageTypeKind.DEDUCTION} then -${PayslipLinesContributionsView.amount} else ${PayslipLinesContributionsView.amount} end`;

// The amount of each box of a salary certificate, in the base currency. It sums the issued and paid
// payslips of the employee in the year:
// - a line goes in the box of its wage type, e.g. the monthly salary (1000) in 1;
// - a contribution deducted from the salary goes in the box of its system wage type, e.g. the AHV
//   (5010) in 9 and the BVG (5050) in 10.1.
// The wage types are those booked in the box.
// A deduction is negative, e.g. the correction of daily allowances (2050) reduces box 1. The gross
// (8) and the net salary (11) are left to the reader.
// Wegleitung zum Ausfüllen des Lohnausweises bzw. der Rentenbescheinigung
export const SalaryCertificateBoxesView = PayrollSchema.view("salary_certificate_boxes")
  .with({ securityBarrier: true })
  .as((qb) =>
    qb
      .select({
        salaryCertificateId: sql<string>`${SalaryCertificatesSchema.id}`.as(
          "salary_certificate_id",
        ),
        organizationId: SalaryCertificatesSchema.organizationId,
        box: WageTypesSchema.salaryCertificateBox,
        // TODO: move _currency from queries again? duplicate decimalsShift
        amount: castCurrencyValue(
          sql`sum(${convertToBaseCurrency({
            amount: signedAmount(),
            exchangeRate: PayslipsSchema.exchangeRate,
            decimalsShift: sql`${BaseCurrenciesSchema.decimals} - ${CurrenciesSchema.decimals}`,
          })})`,
        ).as("amount"),
        wageTypes: sql<
          Pick<WageType, "code" | "name">[]
        >`jsonb_agg(distinct jsonb_build_object('code', ${WageTypesSchema.code}, 'name', ${WageTypesSchema.name}))`.as(
          "wage_types",
        ),
      })
      .from(PayslipLinesContributionsView)
      .innerJoin(PayslipsSchema, eq(PayslipsSchema.id, PayslipLinesContributionsView.payslipId))
      .innerJoin(EmploymentsSchema, eq(EmploymentsSchema.id, PayslipsSchema.employmentId))
      .innerJoin(
        SalaryCertificatesSchema,
        and(
          eq(SalaryCertificatesSchema.employeeId, EmploymentsSchema.employeeId),
          eq(SalaryCertificatesSchema.year, sql`extract(year from ${PayslipsSchema.startOn})`),
        ),
      )
      .leftJoin(
        SystemWageTypesSchema,
        and(
          eq(SystemWageTypesSchema.organizationId, PayslipLinesContributionsView.organizationId),
          isEmployeeContribution,
          eq(SystemWageTypesSchema.purpose, contributionPurpose),
        ),
      )
      .innerJoin(
        WageTypesSchema,
        eq(
          WageTypesSchema.id,
          sql`coalesce(${PayslipLinesContributionsView.wageTypeId}, ${SystemWageTypesSchema.wageTypeId})`,
        ),
      )
      .innerJoin(CurrenciesSchema, eq(CurrenciesSchema.code, PayslipsSchema.currency))
      .innerJoin(
        AccountingSettingsSchema,
        eq(AccountingSettingsSchema.organizationId, PayslipsSchema.organizationId),
      )
      .innerJoin(
        BaseCurrenciesSchema,
        eq(BaseCurrenciesSchema.code, AccountingSettingsSchema.baseCurrency),
      )
      .where(
        and(
          inArray(PayslipsSchema.status, [PayslipStatus.ISSUED, PayslipStatus.PAID]),
          isNotNull(WageTypesSchema.salaryCertificateBox),
          userBelongsToValidOrg(SalaryCertificatesSchema.organizationId),
        ),
      )
      .groupBy(
        SalaryCertificatesSchema.id,
        SalaryCertificatesSchema.organizationId,
        WageTypesSchema.salaryCertificateBox,
      ),
  );
