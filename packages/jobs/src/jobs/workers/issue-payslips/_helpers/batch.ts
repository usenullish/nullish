import { assertArrayExactlyOne, assertNonNullish } from "@usenullish/nullish-common";
import { type Tx, updateMany } from "@usenullish/nullish-db";
import { BatchStatus, DbSchema, PayslipStatus } from "@usenullish/nullish-schema/db";
import { type Records, RecordsSchema } from "@usenullish/nullish-schema/records";
import { and, eq } from "drizzle-orm";

type Batch = Records["Payroll"]["Batches"]["Select"];

const batchesTable = DbSchema.Payroll.Batches.BatchesSchema;
const payslipsTable = DbSchema.Payroll.Payslips.PayslipsSchema;

export const issuePayslips = async ({
  tx,
  batchId,
}: {
  tx: Tx;
  batchId: Batch["id"];
}): Promise<void> => {
  const where = and(
    eq(payslipsTable.batchId, batchId),
    eq(payslipsTable.status, PayslipStatus.DRAFT),
  );

  assertNonNullish(where);

  await updateMany({
    tx,
    table: payslipsTable,
    values: { status: PayslipStatus.ISSUED },
    returningSchema: RecordsSchema.Payroll.PayslipsSchema.SelectPayslipsSchema,
    where,
  });
};

export const closeBatch = async ({
  tx,
  batchId,
}: {
  tx: Tx;
  batchId: Batch["id"];
}): Promise<void> => {
  const batches = await updateMany({
    tx,
    table: batchesTable,
    values: { status: BatchStatus.CLOSED },
    returningSchema: RecordsSchema.Payroll.BatchesSchema.SelectBatchesSchema,
    where: eq(batchesTable.id, batchId),
  });

  assertArrayExactlyOne(batches);
};
