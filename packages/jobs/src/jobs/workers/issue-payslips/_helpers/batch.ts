import { assertArrayExactlyOne } from "@usenullish/nullish-common";
import { type Tx, updateMany } from "@usenullish/nullish-db";
import { BatchStatus, DbSchema } from "@usenullish/nullish-schema/db";
import { type Records, RecordsSchema } from "@usenullish/nullish-schema/records";
import { eq } from "drizzle-orm";

type Batch = Records["Payroll"]["Batches"]["Select"];

const batchesTable = DbSchema.Payroll.Batches.BatchesSchema;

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
