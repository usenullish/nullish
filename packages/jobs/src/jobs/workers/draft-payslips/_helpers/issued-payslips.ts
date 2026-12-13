import type { Tx } from "@usenullish/nullish-db";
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
import { and, eq, gte, lt, ne, sql } from "drizzle-orm";
import * as z from "zod";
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
});

export type IssuedEmployeePayslip = z.infer<typeof IssuedEmployeePayslipSchema>;

const employmentsTable = DbSchema.Payroll.Employments.EmploymentsSchema;
const payslipsTable = DbSchema.Payroll.Payslips.PayslipsSchema;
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
  payslip: Pick<PayslipStatutoryContribution["payslip"], "employeeId" | "startOn">;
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

  const rows = await tx
    .select({
      employmentId: payslipsTable.employmentId,
      bases: {
        lines: sumLines(),
        socialSecurity: sql`coalesce(max(${socialSecurityBases.base}), 0)`.mapWith(
          statutoryContributionsTable.base,
        ),
        unemploymentInsurance: sql`coalesce(max(${unemploymentInsuranceBases.base}), 0)`.mapWith(
          statutoryContributionsTable.base,
        ),
      },
      paysUnemploymentInsurance: statutoryScopeView.paysUnemploymentInsurance,
    })
    .from(payslipsTable)
    .innerJoin(employmentsTable, eq(employmentsTable.id, payslipsTable.employmentId))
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
        // TODO: extract first of year
        gte(payslipsTable.startOn, new Date(Date.UTC(payslip.startOn.getUTCFullYear(), 0, 1))),
        lt(payslipsTable.endOn, payslip.startOn),
        eq(statutoryScopeView.paysSocialSecurity, true),
      ),
    )
    .groupBy(payslipsTable.id, statutoryScopeView.paysUnemploymentInsurance);

  return rows.map((row) => IssuedEmployeePayslipSchema.parse(row));
};
