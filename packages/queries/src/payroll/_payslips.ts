import { selectMany, type Tx } from "@usenullish/nullish-db";
import { DbSchema } from "@usenullish/nullish-schema/db";
import { type Records, RecordsSchema } from "@usenullish/nullish-schema/records";
import { and, eq, inArray } from "drizzle-orm";

type Payslip = Records["Payroll"]["Payslips"]["Select"];
type PayslipAggregates = Records["Payroll"]["PayslipAggregates"]["Select"];

const payslipsTable = DbSchema.Payroll.Payslips.PayslipsSchema;
const aggregatesTable = DbSchema.Payroll.PayslipAggregates.PayslipAggregatesSchema;

export const listPayslipsByIds = async ({
  tx,
  batchId,
  ids,
}: {
  tx: Tx;
  batchId: Payslip["batchId"];
  ids: [Payslip["id"], ...Payslip["id"][]];
}): Promise<Payslip[]> =>
  await selectMany({
    tx,
    table: payslipsTable,
    schema: RecordsSchema.Payroll.PayslipsSchema.SelectPayslipsSchema,
    where: and(eq(payslipsTable.batchId, batchId), inArray(payslipsTable.id, ids)),
  });

export const listPayslipAggregates = async ({
  tx,
  payslipIds,
}: {
  tx: Tx;
  payslipIds: Payslip["id"][];
}): Promise<PayslipAggregates[]> =>
  await selectMany({
    tx,
    table: aggregatesTable,
    schema: RecordsSchema.Payroll.PayslipAggregatesSchema.SelectPayslipAggregatesSchema,
    where: inArray(aggregatesTable.payslipId, payslipIds),
  });
