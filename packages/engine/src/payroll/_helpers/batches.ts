import { assertArrayExactlyOne } from "@usenullish/nullish-common";
import { selectMany, type Tx } from "@usenullish/nullish-db";
import { DbSchema } from "@usenullish/nullish-schema/db";
import { type Records, RecordsSchema } from "@usenullish/nullish-schema/records";
import { and, eq, gte, isNull, lte, or } from "drizzle-orm";

type SelectBatch = Records["Payroll"]["Batches"]["Select"];
type Wage = Records["Payroll"]["Wages"]["Select"];

const batchesTable = DbSchema.Payroll.Batches.BatchesSchema;
const wagesTable = DbSchema.Payroll.Wages.WagesSchema;

export const getBatch = async ({
  tx,
  id,
}: { tx: Tx } & Pick<SelectBatch, "id">): Promise<SelectBatch> => {
  const batches = await selectMany({
    tx,
    table: batchesTable,
    schema: RecordsSchema.Payroll.BatchesSchema.SelectBatchesSchema,
    where: eq(batchesTable.id, id),
  });

  assertArrayExactlyOne(batches);

  const [batch] = batches;
  return batch;
};

export const listWageCurrencies = async ({
  tx,
  organizationId,
  batch,
}: {
  tx: Tx;
  organizationId: Wage["organizationId"];
  batch: Pick<SelectBatch, "startOn" | "endOn">;
}): Promise<Wage["currency"][]> => {
  const rows = await tx
    .selectDistinct({ currency: wagesTable.currency })
    .from(wagesTable)
    .where(
      and(
        eq(wagesTable.organizationId, organizationId),
        lte(wagesTable.startOn, batch.endOn),
        or(isNull(wagesTable.endOn), gte(wagesTable.endOn, batch.startOn)),
      ),
    );

  return rows.map(
    (row) =>
      RecordsSchema.Payroll.WagesSchema.SelectWagesSchema.pick({ currency: true }).parse(row)
        .currency,
  );
};
