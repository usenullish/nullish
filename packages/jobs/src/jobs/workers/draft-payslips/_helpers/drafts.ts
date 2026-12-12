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
type IndividualContributionAmount = Records["Payroll"]["IndividualContributionAmounts"]["Select"];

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

const employmentsTable = DbSchema.Payroll.Employments.EmploymentsSchema;
const positionsTable = DbSchema.Payroll.Employments.PositionsSchema;
const bankRelationsTable = DbSchema.Payroll.BankRelations.EmployeeBankRelationsSchema;
const wagesTable = DbSchema.Payroll.Wages.WagesSchema;
const payslipsTable = DbSchema.Payroll.Payslips.PayslipsSchema;
const individualContributionAmountsTable =
  DbSchema.Payroll.IndividualContributionAmounts.IndividualContributionAmountsSchema;

// Does the table's startOn/endOn covers the batch startOn/endOn
const overlaps = ({
  table,
  batch,
}: {
  table: { startOn: PgColumn; endOn: PgColumn };
  batch: BatchDates;
}): SQL | undefined =>
  and(lte(table.startOn, batch.endOn), or(isNull(table.endOn), gte(table.endOn, batch.startOn)));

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
      payslip: {
        startOn: sql`greatest(${employmentsTable.startOn}, ${batch.startOn})`.mapWith(
          employmentsTable.startOn,
        ),
        endOn: sql`least(${employmentsTable.endOn}, ${batch.endOn})`.mapWith(
          employmentsTable.endOn,
        ),
      },
    })
    .from(employmentsTable)
    .innerJoin(
      positionsTable,
      and(
        eq(positionsTable.employmentId, employmentsTable.id),
        overlaps({ table: positionsTable, batch }),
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
        overlaps({ table: employmentsTable, batch }),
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
      overlaps({ table: wagesTable, batch }),
    ),
  });

export const listBatchIndividualContributionAmounts = ({
  tx,
  employmentIds,
  batch,
}: {
  tx: Tx;
  employmentIds: [Employment["id"], ...Employment["id"][]];
  batch: BatchDates;
}): Promise<IndividualContributionAmount[]> =>
  selectMany({
    tx,
    table: individualContributionAmountsTable,
    schema:
      RecordsSchema.Payroll.IndividualContributionAmountsSchema
        .SelectIndividualContributionAmountsSchema,
    where: and(
      inArray(individualContributionAmountsTable.employmentId, employmentIds),
      overlaps({ table: individualContributionAmountsTable, batch }),
    ),
  });
