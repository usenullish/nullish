import { selectMany, type Tx } from "@usenullish/nullish-db";
import {
  DbSchema,
  DbView,
  StatutoryContribution,
  WageTypeContribution,
  WageTypeKind,
} from "@usenullish/nullish-schema/db";
import { type Records, RecordsSchema } from "@usenullish/nullish-schema/records";
import {
  and,
  desc,
  eq,
  getTableColumns,
  gte,
  inArray,
  isNull,
  lte,
  ne,
  notExists,
  or,
  type SQL,
  sql,
} from "drizzle-orm";
import * as z from "zod";
import type { PgColumn } from "drizzle-orm/pg-core";

type Batch = Records["Payroll"]["Batches"]["Select"];
type Employment = Records["Payroll"]["Employments"]["Select"];
type Wage = Records["Payroll"]["Wages"]["Select"];
type Payslip = Records["Payroll"]["Payslips"]["Select"];

export type PayslipIds = [Payslip["id"], ...Payslip["id"][]];

type BatchDates = Pick<Batch, "startOn" | "endOn">;

const EmploymentToDraftSchema = z.strictObject({
  employment: RecordsSchema.Payroll.EmploymentsSchema.SelectEmploymentsSchema,
  positionId: RecordsSchema.Payroll.EmploymentsSchema.SelectPositionsSchema.shape.id,
  bankRelationId:
    RecordsSchema.Payroll.EmployeeBankRelationsSchema.SelectEmployeeBankRelationsSchema.shape.id.nullable(),
  payslip: RecordsSchema.Payroll.PayslipsSchema.SelectPayslipsSchema.pick({
    startOn: true,
    endOn: true,
  }),
});

export type EmploymentToDraft = z.infer<typeof EmploymentToDraftSchema>;

const PayslipWageSchema = z.strictObject({
  payslipId: RecordsSchema.Payroll.PayslipsSchema.SelectPayslipsSchema.shape.id,
  wage: RecordsSchema.Payroll.WagesSchema.SelectWagesSchema.pick({
    organizationId: true,
    wageTypeId: true,
    quantity: true,
    unitPrice: true,
  }),
  days: RecordsSchema.Payroll.PayslipsSchema.SelectPayslipsSchema.pick({
    startOn: true,
    endOn: true,
  }),
});

export type PayslipWage = z.infer<typeof PayslipWageSchema>;

const PayslipStatutoryContributionSchema = z.strictObject({
  organizationId: RecordsSchema.Payroll.PayslipsSchema.SelectPayslipsSchema.shape.organizationId,
  payslipId: RecordsSchema.Payroll.PayslipsSchema.SelectPayslipsSchema.shape.id,
  rate: RecordsSchema.Payroll.ContributionRatesSchema.SelectStatutoryContributionRatesSchema.pick({
    id: true,
    payer: true,
  }),
  base: RecordsSchema.Payroll.PayslipsSchema.SelectPayslipLinesSchema.shape.amount,
});

export type PayslipStatutoryContribution = z.infer<typeof PayslipStatutoryContributionSchema>;

const PayslipIndividualContributionAmountSchema = z.strictObject({
  payslipId: RecordsSchema.Payroll.PayslipsSchema.SelectPayslipsSchema.shape.id,
  amount:
    RecordsSchema.Payroll.IndividualContributionAmountsSchema
      .SelectIndividualContributionAmountsSchema,
});

export type PayslipIndividualContributionAmount = z.infer<
  typeof PayslipIndividualContributionAmountSchema
>;

const employmentsTable = DbSchema.Payroll.Employments.EmploymentsSchema;
const positionsTable = DbSchema.Payroll.Employments.PositionsSchema;
const bankRelationsTable = DbSchema.Payroll.BankRelations.EmployeeBankRelationsSchema;
const wagesTable = DbSchema.Payroll.Wages.WagesSchema;
const payslipsTable = DbSchema.Payroll.Payslips.PayslipsSchema;
const individualContributionAmountsTable =
  DbSchema.Payroll.IndividualContributionAmounts.IndividualContributionAmountsSchema;
const payslipLinesTable = DbSchema.Payroll.Payslips.PayslipLinesSchema;
const wageTypesTable = DbSchema.Payroll.WageTypes.WageTypesSchema;
const wageTypeContributionsTable = DbSchema.Payroll.WageTypes.WageTypeContributionsSchema;
const statutoryContributionRatesTable =
  DbSchema.Payroll.StatutoryContributionRates.StatutoryContributionRatesSchema;
const statutoryScopeView = DbView.Payroll.PayslipStatutoryScope.PayslipStatutoryScopeView;

// Does the table's startOn/endOn covers the range, e.g. the batch or a payslip
const overlaps = ({
  table,
  range,
}: {
  table: { startOn: PgColumn; endOn: PgColumn };
  range: { startOn: PgColumn | Date; endOn: PgColumn | Date };
}): SQL | undefined =>
  and(lte(table.startOn, range.endOn), or(isNull(table.endOn), gte(table.endOn, range.startOn)));

// The days the table's startOn/endOn shares with the range, e.g. the batch or a payslip
const sharedDays = ({
  table,
  range,
}: {
  table: { startOn: PgColumn; endOn: PgColumn };
  range: { startOn: PgColumn | Date; endOn: PgColumn | Date };
}) => ({
  startOn: sql`greatest(${table.startOn}, ${range.startOn})`.mapWith(table.startOn),
  endOn: sql`least(${table.endOn}, ${range.endOn})`.mapWith(table.endOn),
});

// The employments without payslips for the batch (period) extended with their
// active bank account and position id for the same period.
export const listEmploymentsToDraft = async ({
  tx,
  organizationId,
  batch,
}: {
  tx: Tx;
  organizationId: Employment["organizationId"];
  batch: BatchDates;
}): Promise<EmploymentToDraft[]> => {
  const whereNoPayslips = notExists(
    tx
      .select()
      .from(payslipsTable)
      .where(
        and(
          eq(payslipsTable.employmentId, employmentsTable.id),
          lte(payslipsTable.startOn, batch.endOn),
          gte(payslipsTable.endOn, batch.startOn),
        ),
      ),
  );

  // One payslip per employment, with its position at the end of the batch. E.g. 80 % until 19 March
  // and 100 % from 20 March: one payslip for March, with the 100 % position. The wages, each with its
  // own dates, still pay 80 % until the 19th and 100 % from the 20th.
  // Swissdec ELM 6.0.1, Kap. 10.6.1: "Bei einer untermonatigen Änderung des Beschäftigungsgrads gilt
  // immer der Beschäftigungsgrad zum Zeitpunkt der Lohnauszahlung"
  const rows = await tx
    .selectDistinctOn([employmentsTable.id], {
      employment: getTableColumns(employmentsTable),
      positionId: positionsTable.id,
      bankRelationId: bankRelationsTable.id,
      // The payslip runs over the days of the month the employee works. E.g. for March:
      // - works all month: 1 to 31 March
      // - starts on 15 March: 15 to 31 March
      // - leaves on 10 March: 1 to 10 March
      payslip: sharedDays({ table: employmentsTable, range: batch }),
    })
    .from(employmentsTable)
    .innerJoin(
      positionsTable,
      and(
        eq(positionsTable.employmentId, employmentsTable.id),
        overlaps({ table: positionsTable, range: batch }),
      ),
    )
    .leftJoin(
      bankRelationsTable,
      and(
        eq(bankRelationsTable.employeeId, employmentsTable.employeeId),
        isNull(bankRelationsTable.disabledAt),
      ),
    )
    .where(
      and(
        eq(employmentsTable.organizationId, organizationId),
        overlaps({ table: employmentsTable, range: batch }),
        whereNoPayslips,
      ),
    )
    .orderBy(employmentsTable.id, desc(positionsTable.startOn));

  return rows.map((row) => EmploymentToDraftSchema.parse(row));
};

export const listBatchWages = ({
  tx,
  employmentIds,
  batch,
}: {
  tx: Tx;
  employmentIds: [Employment["id"], ...Employment["id"][]];
  batch: BatchDates;
}): Promise<Wage[]> =>
  selectMany({
    tx,
    table: wagesTable,
    schema: RecordsSchema.Payroll.WagesSchema.SelectWagesSchema,
    where: and(
      inArray(wagesTable.employmentId, employmentIds),
      overlaps({ table: wagesTable, range: batch }),
    ),
  });

// The wages of the payslips, each with the days of its payslip it is paid for. E.g. on a payslip from
// 1 to 31 March with a raise on 20 March, the old salary is paid from 1 to 19 March and the new one
// from 20 to 31 March. A wage outside its payslip is left out, e.g. an employee starting on 15 March
// gets a payslip from 15 to 31 March, a wage entered from 1 to 10 March gives no line.
//
// Unlike the positions, the database does not require a wage to lie within its employment, because a
// wage usually has no end and setting the exit of an employment would then have to cut its wages too.
export const listPayslipWages = async ({
  tx,
  payslipIds,
}: {
  tx: Tx;
  payslipIds: PayslipIds;
}): Promise<PayslipWage[]> => {
  const rows = await tx
    .select({
      payslipId: payslipsTable.id,
      wage: {
        organizationId: wagesTable.organizationId,
        wageTypeId: wagesTable.wageTypeId,
        quantity: wagesTable.quantity,
        unitPrice: wagesTable.unitPrice,
      },
      days: sharedDays({ table: wagesTable, range: payslipsTable }),
    })
    .from(payslipsTable)
    .innerJoin(
      wagesTable,
      and(
        eq(wagesTable.employmentId, payslipsTable.employmentId),
        overlaps({ table: wagesTable, range: payslipsTable }),
      ),
    )
    .where(inArray(payslipsTable.id, payslipIds))
    .orderBy(payslipsTable.id, wagesTable.startOn);

  return rows.map((row) => PayslipWageSchema.parse(row));
};

// The amounts of the payslips, valid on at least one day of their payslip. E.g. an employee leaving
// on 10 March gets a payslip from 1 to 10 March, an amount starting on 15 March is left out.
export const listPayslipIndividualContributionAmounts = async ({
  tx,
  payslipIds,
}: {
  tx: Tx;
  payslipIds: PayslipIds;
}): Promise<PayslipIndividualContributionAmount[]> => {
  const rows = await tx
    .select({
      payslipId: payslipsTable.id,
      amount: getTableColumns(individualContributionAmountsTable),
    })
    .from(payslipsTable)
    .innerJoin(
      individualContributionAmountsTable,
      and(
        eq(individualContributionAmountsTable.employmentId, payslipsTable.employmentId),
        overlaps({ table: individualContributionAmountsTable, range: payslipsTable }),
      ),
    )
    .where(inArray(payslipsTable.id, payslipIds));

  return rows.map((row) => PayslipIndividualContributionAmountSchema.parse(row));
};

// The statutory contributions of the payslips:
// - one for the AHV/IV/EO and one for the ALV, each with its rate on the last day of the payslip;
// - on the lines subject to the AHV, minus the deductions subject to the AHV;
// - only those the payslip pays, see the statutory scope;
// - minus 1/12 of the retiree exemption when the payslip has it, but never below 0 (e.g. CHF 16,800 a year, 1,400 a month)
// Swissdec ELM 6.0.1, Kap. 8.1 AHV/ALV, Kap. 8.1.5 Rentnerfreibetrag and Kap. 5.1.2 Beitragspflicht
export const listPayslipStatutoryContributions = async ({
  tx,
  payslipIds,
}: {
  tx: Tx;
  payslipIds: PayslipIds;
}): Promise<PayslipStatutoryContribution[]> => {
  const alvWhere = or(
    ne(statutoryContributionRatesTable.contribution, StatutoryContribution.UNEMPLOYMENT_INSURANCE),
    eq(statutoryScopeView.paysUnemploymentInsurance, true),
  );

  // By law (Kap. 8.1.5), someone who keeps working after reaching the reference age pays no AHV/IV/EO on the first CHF 1,400 of their monthly salary, i.e. 16,800 a year.
  // Without this step, the payslip would charge AHV on the full salary and both the employee and the employer would pay too much. Unless the employee waives the exemption for that year.
  const retireeExemption = sql`case when ${statutoryScopeView.hasRetireeExemption} then div(coalesce(${statutoryContributionRatesTable.retireeAnnualExemption}, 0), 12) else 0 end`;

  const rows = await tx
    .select({
      organizationId: payslipsTable.organizationId,
      payslipId: payslipsTable.id,
      rate: {
        id: statutoryContributionRatesTable.id,
        payer: statutoryContributionRatesTable.payer,
      },
      base: sql`greatest(sum(case when ${wageTypesTable.kind} = ${WageTypeKind.DEDUCTION} then -${payslipLinesTable.amount} else ${payslipLinesTable.amount} end) - ${retireeExemption}, 0)`.mapWith(
        payslipLinesTable.amount,
      ),
    })
    .from(payslipsTable)
    .innerJoin(
      statutoryScopeView,
      and(
        eq(statutoryScopeView.payslipId, payslipsTable.id),
        eq(statutoryScopeView.paysSocialSecurity, true),
      ),
    )
    .innerJoin(
      statutoryContributionRatesTable,
      overlaps({
        table: statutoryContributionRatesTable,
        range: { startOn: payslipsTable.endOn, endOn: payslipsTable.endOn },
      }),
    )
    .innerJoin(payslipLinesTable, eq(payslipLinesTable.payslipId, payslipsTable.id))
    .innerJoin(wageTypesTable, eq(wageTypesTable.id, payslipLinesTable.wageTypeId))
    .innerJoin(
      wageTypeContributionsTable,
      and(
        eq(wageTypeContributionsTable.wageTypeId, wageTypesTable.id),
        eq(wageTypeContributionsTable.contribution, WageTypeContribution.SOCIAL_SECURITY),
      ),
    )
    .where(and(inArray(payslipsTable.id, payslipIds), alvWhere))
    .groupBy(
      payslipsTable.id,
      statutoryContributionRatesTable.id,
      statutoryScopeView.hasRetireeExemption,
    );

  return rows.map((row) => PayslipStatutoryContributionSchema.parse(row));
};
