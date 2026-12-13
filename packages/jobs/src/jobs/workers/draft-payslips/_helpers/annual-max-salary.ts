import type { Tx } from "@usenullish/nullish-db";
import { assertArrayExactlyOne, nonNullish } from "@usenullish/nullish-common";
import {
  DbSchema,
  DbView,
  PayslipContributionPayer,
  PayslipStatus,
  StatutoryContribution,
  WageTypeContribution,
  WageTypeKind,
} from "@usenullish/nullish-schema/db";
import { type Records, RecordsSchema } from "@usenullish/nullish-schema/records";
import { and, eq, gte, lt, ne, sql } from "drizzle-orm";
import * as z from "zod";
import type { PayslipStatutoryContribution } from "./drafts";

type Payslip = Records["Payroll"]["Payslips"]["Select"];

export type AnnualMaxSalaryContribution = {
  contribution: PayslipStatutoryContribution;
  annualMaxSalary: NonNullable<PayslipStatutoryContribution["rate"]["annualMaxSalary"]>;
};

const PayslipEmploymentSchema = z.strictObject({
  employmentId: RecordsSchema.Payroll.PayslipsSchema.SelectPayslipsSchema.shape.employmentId,
  startOn: RecordsSchema.Payroll.PayslipsSchema.SelectPayslipsSchema.shape.startOn,
  endOn: RecordsSchema.Payroll.PayslipsSchema.SelectPayslipsSchema.shape.endOn,
  employmentStartOn: RecordsSchema.Payroll.EmploymentsSchema.SelectEmploymentsSchema.shape.startOn,
});

export type PayslipEmployment = z.infer<typeof PayslipEmploymentSchema>;

const IssuedUnemploymentInsurancePayslipSchema = z.strictObject({
  base: RecordsSchema.Payroll.PayslipsSchema.SelectPayslipLinesSchema.shape.amount,
  unemploymentInsuranceBase:
    RecordsSchema.Payroll.PayslipsSchema.SelectPayslipLinesSchema.shape.amount,
});

export type IssuedUnemploymentInsurancePayslip = z.infer<
  typeof IssuedUnemploymentInsurancePayslipSchema
>;

const employmentsTable = DbSchema.Payroll.Employments.EmploymentsSchema;
const payslipsTable = DbSchema.Payroll.Payslips.PayslipsSchema;
const payslipLinesTable = DbSchema.Payroll.Payslips.PayslipLinesSchema;
const statutoryContributionsTable = DbSchema.Payroll.Payslips.PayslipStatutoryContributionsSchema;
const statutoryContributionRatesTable =
  DbSchema.Payroll.StatutoryContributionRates.StatutoryContributionRatesSchema;
const wageTypesTable = DbSchema.Payroll.WageTypes.WageTypesSchema;
const wageTypeContributionsTable = DbSchema.Payroll.WageTypes.WageTypeContributionsSchema;
const statutoryScopeView = DbView.Payroll.PayslipStatutoryScope.PayslipStatutoryScopeView;

// The payslip with the start of its employment
export const getPayslipEmployment = async ({
  tx,
  payslipId,
}: {
  tx: Tx;
  payslipId: Payslip["id"];
}): Promise<PayslipEmployment> => {
  const rows = await tx
    .select({
      employmentId: payslipsTable.employmentId,
      startOn: payslipsTable.startOn,
      endOn: payslipsTable.endOn,
      employmentStartOn: employmentsTable.startOn,
    })
    .from(payslipsTable)
    .innerJoin(employmentsTable, eq(employmentsTable.id, payslipsTable.employmentId))
    .where(eq(payslipsTable.id, payslipId));

  assertArrayExactlyOne(rows);

  const [row] = rows;
  return PayslipEmploymentSchema.parse(row);
};

// The issued payslips of the employment paying the ALV earlier in the year, each with:
// - its base: the lines subject to the AHV minus the deductions subject to the AHV;
// - its stored ALV base, taken from the row of the employee since the employer's has the same base.
export const listIssuedUnemploymentInsurancePayslips = async ({
  tx,
  payslip,
}: {
  tx: Tx;
  payslip: PayslipEmployment;
}): Promise<IssuedUnemploymentInsurancePayslip[]> => {
  const unemploymentInsuranceBases = tx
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
        eq(
          statutoryContributionRatesTable.contribution,
          StatutoryContribution.UNEMPLOYMENT_INSURANCE,
        ),
      ),
    )
    .where(eq(statutoryContributionsTable.payer, PayslipContributionPayer.EMPLOYEE))
    .as("alv_bases");

  const rows = await tx
    .select({
      // TODO: maybe refactor same as in draft
      base: sql`sum(case when ${wageTypesTable.kind} = ${WageTypeKind.DEDUCTION} then -${payslipLinesTable.amount} else ${payslipLinesTable.amount} end)`.mapWith(
        payslipLinesTable.amount,
      ),
      unemploymentInsuranceBase: sql`coalesce(max(${unemploymentInsuranceBases.base}), 0)`.mapWith(
        statutoryContributionsTable.base,
      ),
    })
    .from(payslipsTable)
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
    .leftJoin(
      unemploymentInsuranceBases,
      eq(unemploymentInsuranceBases.payslipId, payslipsTable.id),
    )
    .where(
      and(
        eq(payslipsTable.employmentId, payslip.employmentId),
        ne(payslipsTable.status, PayslipStatus.DRAFT),
        gte(payslipsTable.startOn, new Date(Date.UTC(payslip.startOn.getUTCFullYear(), 0, 1))),
        lt(payslipsTable.endOn, payslip.startOn),
        eq(statutoryScopeView.paysUnemploymentInsurance, true),
      ),
    )
    .groupBy(payslipsTable.id);

  return rows.map((row) => IssuedUnemploymentInsurancePayslipSchema.parse(row));
};

// The contributions as they are, and those whose rate has a yearly maximum salary with that maximum,
// up to which the worker caps the base
export const splitAnnualMaxSalaryContributions = ({
  contributions,
}: {
  contributions: PayslipStatutoryContribution[];
}): [PayslipStatutoryContribution[], AnnualMaxSalaryContribution[]] =>
  contributions.reduce<[PayslipStatutoryContribution[], AnnualMaxSalaryContribution[]]>(
    ([withoutMax, withMax], contribution) => {
      const {
        rate: { annualMaxSalary },
      } = contribution;

      return nonNullish(annualMaxSalary)
        ? [withoutMax, [...withMax, { contribution, annualMaxSalary }]]
        : [[...withoutMax, contribution], withMax];
    },
    [[], []],
  );
