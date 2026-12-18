import type { Tx } from "@usenullish/nullish-db";
import { firstDayOfYear, nonNullish } from "@usenullish/nullish-common";
import {
  DbSchema,
  DbView,
  PayslipContributionPayer,
  PayslipStatus,
  StatutoryContribution,
  WageTypeContribution,
} from "@usenullish/nullish-schema/db";
import { RecordsSchema } from "@usenullish/nullish-schema/records";
import { ViewsSchema } from "@usenullish/nullish-schema/views";
import { and, eq, gte, lt, ne, sql, type SQLWrapper } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import * as z from "zod";
import type { AnnualMaxSalaryContribution } from "./annual-max-salary";
import { convertBetweenCurrencies } from "./_currency";
import type { PayslipStatutoryContribution } from "./drafts";
import { sumLines } from "./lines";

const IssuedEmployeePayslipSchema = z.strictObject({
  employmentId: RecordsSchema.Payroll.PayslipsSchema.SelectPayslipsSchema.shape.employmentId,
  bases: z.strictObject({
    lines: RecordsSchema.Payroll.PayslipsSchema.SelectPayslipLinesSchema.shape.amount,
    socialSecurity: RecordsSchema.Payroll.PayslipsSchema.SelectPayslipLinesSchema.shape.amount,
    unemploymentInsurance:
      RecordsSchema.Payroll.PayslipsSchema.SelectPayslipLinesSchema.shape.amount,
  }),
  paysUnemploymentInsurance:
    ViewsSchema.Payroll.PayslipStatutoryScopeView.SelectPayslipStatutoryScopeView.shape
      .paysUnemploymentInsurance,
  hasRetireeExemption:
    ViewsSchema.Payroll.PayslipStatutoryScopeView.SelectPayslipStatutoryScopeView.shape
      .hasRetireeExemption,
});

export type IssuedEmployeePayslip = z.infer<typeof IssuedEmployeePayslipSchema>;

const currenciesTable = DbSchema.Core.Currencies.CurrenciesSchema;
const draftCurrenciesTable = alias(currenciesTable, "draft_currencies");
const employmentsTable = DbSchema.Payroll.Employments.EmploymentsSchema;
const payslipsTable = DbSchema.Payroll.Payslips.PayslipsSchema;
const draftsTable = alias(payslipsTable, "drafts");
const payslipLinesTable = DbSchema.Payroll.Payslips.PayslipLinesSchema;
const statutoryContributionsTable = DbSchema.Payroll.Payslips.PayslipStatutoryContributionsSchema;
const statutoryContributionRatesTable =
  DbSchema.Payroll.StatutoryContributionRates.StatutoryContributionRatesSchema;
const wageTypesTable = DbSchema.Payroll.WageTypes.WageTypesSchema;
const wageTypeContributionsTable = DbSchema.Payroll.WageTypes.WageTypeContributionsSchema;
const statutoryScopeView = DbView.Payroll.PayslipStatutoryScope.PayslipStatutoryScopeView;

// The issued payslips of the employee paying the AHV/IV/EO earlier in the year, all their employments
// in the organization together, each with:
// - its base: the lines subject to the AHV minus the deductions subject to the AHV;
// - its stored AHV/IV/EO and ALV bases, taken from the rows of the employee since the employer's have
//   the same bases;
// - whether it pays the ALV.
export const listIssuedPayslips = async ({
  tx,
  payslip,
}: {
  tx: Tx;
  payslip: Pick<PayslipStatutoryContribution["payslip"], "id" | "employeeId" | "startOn">;
}): Promise<IssuedEmployeePayslip[]> => {
  // Each payslip has an employee row and an employer row, both with the same base, so reading only the employee's row gives that base once, without duplicates.
  const employeeBase = (contribution: StatutoryContribution) =>
    tx
      .select({
        payslipId: statutoryContributionsTable.payslipId,
        base: statutoryContributionsTable.base,
      })
      .from(statutoryContributionsTable)
      .innerJoin(
        statutoryContributionRatesTable,
        and(
          eq(
            statutoryContributionRatesTable.id,
            statutoryContributionsTable.statutoryContributionRateId,
          ),
          eq(statutoryContributionRatesTable.contribution, contribution),
        ),
      )
      .where(eq(statutoryContributionsTable.payer, PayslipContributionPayer.EMPLOYEE));

  const socialSecurityBases = employeeBase(StatutoryContribution.SOCIAL_SECURITY).as(
    "social_security_bases",
  );

  const unemploymentInsuranceBases = employeeBase(StatutoryContribution.UNEMPLOYMENT_INSURANCE).as(
    "unemployment_insurance_bases",
  );

  const convertAmount = (amount: SQLWrapper) =>
    convertBetweenCurrencies({
      amount,
      from: { exchangeRate: payslipsTable.exchangeRate, decimals: currenciesTable.decimals },
      to: { exchangeRate: draftsTable.exchangeRate, decimals: draftCurrenciesTable.decimals },
    });

  const rows = await tx
    .select({
      employmentId: payslipsTable.employmentId,
      bases: {
        lines: convertAmount(sumLines()).mapWith(payslipLinesTable.amount),
        socialSecurity: convertAmount(sql`coalesce(max(${socialSecurityBases.base}), 0)`).mapWith(
          statutoryContributionsTable.base,
        ),
        unemploymentInsurance: convertAmount(
          sql`coalesce(max(${unemploymentInsuranceBases.base}), 0)`,
        ).mapWith(statutoryContributionsTable.base),
      },
      paysUnemploymentInsurance: statutoryScopeView.paysUnemploymentInsurance,
      hasRetireeExemption: statutoryScopeView.hasRetireeExemption,
    })
    .from(payslipsTable)
    .innerJoin(employmentsTable, eq(employmentsTable.id, payslipsTable.employmentId))
    .innerJoin(currenciesTable, eq(currenciesTable.code, payslipsTable.currency))
    .innerJoin(draftsTable, eq(draftsTable.id, payslip.id))
    .innerJoin(draftCurrenciesTable, eq(draftCurrenciesTable.code, draftsTable.currency))
    .innerJoin(statutoryScopeView, eq(statutoryScopeView.payslipId, payslipsTable.id))
    .innerJoin(payslipLinesTable, eq(payslipLinesTable.payslipId, payslipsTable.id))
    .innerJoin(wageTypesTable, eq(wageTypesTable.id, payslipLinesTable.wageTypeId))
    .innerJoin(
      wageTypeContributionsTable,
      and(
        eq(wageTypeContributionsTable.wageTypeId, wageTypesTable.id),
        eq(wageTypeContributionsTable.contribution, WageTypeContribution.SOCIAL_SECURITY),
      ),
    )
    .leftJoin(socialSecurityBases, eq(socialSecurityBases.payslipId, payslipsTable.id))
    .leftJoin(
      unemploymentInsuranceBases,
      eq(unemploymentInsuranceBases.payslipId, payslipsTable.id),
    )
    .where(
      and(
        eq(employmentsTable.employeeId, payslip.employeeId),
        ne(payslipsTable.status, PayslipStatus.DRAFT),
        gte(payslipsTable.startOn, firstDayOfYear(payslip.startOn)),
        lt(payslipsTable.endOn, payslip.startOn),
        eq(statutoryScopeView.paysSocialSecurity, true),
      ),
    )
    .groupBy(
      payslipsTable.id,
      currenciesTable.code,
      draftsTable.id,
      draftCurrenciesTable.code,
      statutoryScopeView.paysUnemploymentInsurance,
      statutoryScopeView.hasRetireeExemption,
    );

  return rows.map((row) => IssuedEmployeePayslipSchema.parse(row));
};

// The contributions to keep as they are, those over the small salary limit and those whose rate has a
// yearly maximum salary with that maximum. A contribution with the small salary exemption is dropped
// while the year stays at or under the limit.
export const splitContributions = ({
  contributions,
  issuedPayslips,
}: {
  contributions: PayslipStatutoryContribution[];
  issuedPayslips: IssuedEmployeePayslip[];
}): [
  PayslipStatutoryContribution[],
  PayslipStatutoryContribution[],
  AnnualMaxSalaryContribution[],
  PayslipStatutoryContribution[],
] => {
  // Cumulate the base of the issued payslips + the draft
  const cumulatedBase = (base: PayslipStatutoryContribution["base"]) =>
    issuedPayslips.reduce((sum, issued) => sum + issued.bases.lines, base);

  return contributions.reduce<
    [
      PayslipStatutoryContribution[],
      PayslipStatutoryContribution[],
      AnnualMaxSalaryContribution[],
      PayslipStatutoryContribution[],
    ]
  >(
    ([asIs, overLimit, withMax, exempted], contribution) => {
      const {
        hasSmallSalaryExemption,
        base,
        rate: { smallSalaryAnnualLimit, annualMaxSalary },
      } = contribution;

      const hasSmallSalaryLimit = hasSmallSalaryExemption && nonNullish(smallSalaryAnnualLimit);

      // If the cumulated base is at or under the small salary limit (2'500 CHF) then no contribution to draft
      if (hasSmallSalaryLimit && cumulatedBase(base) <= smallSalaryAnnualLimit) {
        return [asIs, overLimit, withMax, [...exempted, contribution]];
      }

      // If there is an annual max salary the contributions are capped up to it (only unemployment insurance, ALV)
      if (nonNullish(annualMaxSalary)) {
        return [asIs, overLimit, [...withMax, { contribution, annualMaxSalary }], exempted];
      }

      // It's subject to small salary but, is paid above that limit (> 2'500 CHF)
      if (hasSmallSalaryLimit) {
        return [asIs, [...overLimit, contribution], withMax, exempted];
      }

      // No small salary limit and no max rules
      return [[...asIs, contribution], overLimit, withMax, exempted];
    },
    [[], [], [], []],
  );
};
