import { selectMany, type Tx } from "@usenullish/nullish-db";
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
import { ViewsSchema } from "@usenullish/nullish-schema/views";
import { and, eq, gte, lt, ne, sql } from "drizzle-orm";
import * as z from "zod";
import type { PayslipStatutoryContribution } from "./drafts";

type Payslip = Records["Payroll"]["Payslips"]["Select"];
type Employment = Records["Payroll"]["Employments"]["Select"];

export type RetireeExemptionContribution = {
  contribution: PayslipStatutoryContribution;
  annualExemption: NonNullable<PayslipStatutoryContribution["rate"]["retireeAnnualExemption"]>;
};

const RetireePayslipSchema = z.strictObject({
  employeeId: RecordsSchema.Payroll.EmploymentsSchema.SelectEmploymentsSchema.shape.employeeId,
  startOn: RecordsSchema.Payroll.PayslipsSchema.SelectPayslipsSchema.shape.startOn,
  endOn: RecordsSchema.Payroll.PayslipsSchema.SelectPayslipsSchema.shape.endOn,
  retiresOn: ViewsSchema.Payroll.EmployeeAgesView.SelectEmployeeAgesView.shape.retiresOn.unwrap(),
});

export type RetireePayslip = z.infer<typeof RetireePayslipSchema>;

const IssuedRetireePayslipSchema = z.strictObject({
  base: RecordsSchema.Payroll.PayslipsSchema.SelectPayslipLinesSchema.shape.amount,
  socialSecurityBase: RecordsSchema.Payroll.PayslipsSchema.SelectPayslipLinesSchema.shape.amount,
});

export type IssuedRetireePayslip = z.infer<typeof IssuedRetireePayslipSchema>;

const employmentsTable = DbSchema.Payroll.Employments.EmploymentsSchema;
const payslipsTable = DbSchema.Payroll.Payslips.PayslipsSchema;
const payslipLinesTable = DbSchema.Payroll.Payslips.PayslipLinesSchema;
const statutoryContributionsTable = DbSchema.Payroll.Payslips.PayslipStatutoryContributionsSchema;
const statutoryContributionRatesTable =
  DbSchema.Payroll.StatutoryContributionRates.StatutoryContributionRatesSchema;
const wageTypesTable = DbSchema.Payroll.WageTypes.WageTypesSchema;
const wageTypeContributionsTable = DbSchema.Payroll.WageTypes.WageTypeContributionsSchema;
const employeeAgesView = DbView.Payroll.EmployeeAges.EmployeeAgesView;
const statutoryScopeView = DbView.Payroll.PayslipStatutoryScope.PayslipStatutoryScopeView;

// The payslip with its employee and the date they retire
export const getRetireePayslip = async ({
  tx,
  payslipId,
}: {
  tx: Tx;
  payslipId: Payslip["id"];
}): Promise<RetireePayslip> => {
  const rows = await tx
    .select({
      employeeId: employmentsTable.employeeId,
      startOn: payslipsTable.startOn,
      endOn: payslipsTable.endOn,
      retiresOn: employeeAgesView.retiresOn,
    })
    .from(payslipsTable)
    .innerJoin(employmentsTable, eq(employmentsTable.id, payslipsTable.employmentId))
    .innerJoin(employeeAgesView, eq(employeeAgesView.employeeId, employmentsTable.employeeId))
    .where(eq(payslipsTable.id, payslipId));

  assertArrayExactlyOne(rows);

  const [row] = rows;
  return RetireePayslipSchema.parse(row);
};

// The issued payslips of the employee with the retiree exemption earlier in the year, each with:
// - its base: the lines subject to the AHV minus the deductions subject to the AHV;
// - its stored AHV/IV/EO base, taken from the row of the employee since the employer's has the same base.
export const listIssuedRetireePayslips = async ({
  tx,
  payslip,
}: {
  tx: Tx;
  payslip: RetireePayslip;
}): Promise<IssuedRetireePayslip[]> => {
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
    .as("ahv_bases");


  const rows = await tx
    .select({
      base: sql`sum(case when ${wageTypesTable.kind} = ${WageTypeKind.DEDUCTION} then -${payslipLinesTable.amount} else ${payslipLinesTable.amount} end)`.mapWith(
        payslipLinesTable.amount,
      ),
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
        gte(payslipsTable.startOn, new Date(Date.UTC(payslip.startOn.getUTCFullYear(), 0, 1))),
        lt(payslipsTable.endOn, payslip.startOn),
        eq(statutoryScopeView.hasRetireeExemption, true),
      ),
    )
    .groupBy(payslipsTable.id);

  return rows.map((row) => IssuedRetireePayslipSchema.parse(row));
};

// The employments of the employee, to count the months they are employed
export const listEmployeeEmployments = ({
  tx,
  employeeId,
}: {
  tx: Tx;
  employeeId: Employment["employeeId"];
}): Promise<Employment[]> =>
  selectMany({
    tx,
    table: employmentsTable,
    schema: RecordsSchema.Payroll.EmploymentsSchema.SelectEmploymentsSchema,
    where: eq(employmentsTable.employeeId, employeeId),
  });

// The contributions as they are, and those of a payslip with the retiree exemption with the yearly
// exemption of their rate, from which the worker takes the exemption away
export const splitRetireeExemptionContributions = ({
  contributions,
}: {
  contributions: PayslipStatutoryContribution[];
}): [PayslipStatutoryContribution[], RetireeExemptionContribution[]] =>
  contributions.reduce<[PayslipStatutoryContribution[], RetireeExemptionContribution[]]>(
    ([withoutExemption, withExemption], contribution) => {
      const {
        hasRetireeExemption,
        rate: { retireeAnnualExemption },
      } = contribution;

      return hasRetireeExemption && nonNullish(retireeAnnualExemption)
        ? [
            withoutExemption,
            [...withExemption, { contribution, annualExemption: retireeAnnualExemption }],
          ]
        : [[...withoutExemption, contribution], withExemption];
    },
    [[], []],
  );
