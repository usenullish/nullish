import { selectMany, type Tx } from "@usenullish/nullish-db";
import { DbSchema } from "@usenullish/nullish-schema/db";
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
