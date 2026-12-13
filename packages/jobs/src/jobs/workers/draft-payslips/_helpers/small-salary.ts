import type { Tx } from "@usenullish/nullish-db";
import { nonNullish } from "@usenullish/nullish-common";
import {
  DbSchema,
  DbView,
  PayslipContributionPayer,
  PayslipStatus,
  StatutoryContribution,
  WageTypeContribution,
} from "@usenullish/nullish-schema/db";
import { RecordsSchema } from "@usenullish/nullish-schema/records";
import { and, eq, gte, lt, ne, sql } from "drizzle-orm";
import * as z from "zod";
import type { PayslipStatutoryContribution } from "./drafts";
import { sumLines } from "./lines";

export type SmallSalaryContribution = {
  contribution: PayslipStatutoryContribution;
  smallSalaryAnnualLimit: NonNullable<
    PayslipStatutoryContribution["rate"]["smallSalaryAnnualLimit"]
  >;
};

const IssuedEmployeePayslipSchema = z.strictObject({
  base: RecordsSchema.Payroll.PayslipsSchema.SelectPayslipLinesSchema.shape.amount,
  socialSecurityBase: RecordsSchema.Payroll.PayslipsSchema.SelectPayslipLinesSchema.shape.amount,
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
// - its stored AHV/IV/EO base, taken from the row of the employee since the employer's has the same base.
export const listIssuedEmployeePayslips = async ({
  tx,
  payslip,
}: {
  tx: Tx;
  payslip: Pick<PayslipStatutoryContribution["payslip"], "employeeId" | "startOn">;
}): Promise<IssuedEmployeePayslip[]> => {
  const socialSecurityBases = tx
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
        eq(statutoryContributionRatesTable.contribution, StatutoryContribution.SOCIAL_SECURITY),
      ),
    )
    .where(eq(statutoryContributionsTable.payer, PayslipContributionPayer.EMPLOYEE))
    .as("social_security_bases");

  const rows = await tx
    .select({
      base: sumLines(),
      socialSecurityBase: sql`coalesce(max(${socialSecurityBases.base}), 0)`.mapWith(
        statutoryContributionsTable.base,
      ),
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
    .groupBy(payslipsTable.id);

  return rows.map((row) => IssuedEmployeePayslipSchema.parse(row));
};

// The contributions as they are, and those of a payslip with the small salary exemption with the
// yearly limit of their rate, up to which the worker charges nothing
export const splitSmallSalaryContributions = ({
  contributions,
}: {
  contributions: PayslipStatutoryContribution[];
}): [PayslipStatutoryContribution[], SmallSalaryContribution[]] =>
  contributions.reduce<[PayslipStatutoryContribution[], SmallSalaryContribution[]]>(
    ([withoutSmallSalaryLimit, withSmallSalaryLimit], contribution) => {
      const {
        hasSmallSalaryExemption,
        rate: { smallSalaryAnnualLimit },
      } = contribution;

      return hasSmallSalaryExemption && nonNullish(smallSalaryAnnualLimit)
        ? [
            withoutSmallSalaryLimit,
            [...withSmallSalaryLimit, { contribution, smallSalaryAnnualLimit }],
          ]
        : [[...withoutSmallSalaryLimit, contribution], withSmallSalaryLimit];
    },
    [[], []],
  );
