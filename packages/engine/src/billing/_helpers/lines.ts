import type { Tx } from "@usenullish/nullish-db";
import { insertMany, selectMany } from "@usenullish/nullish-db";
import { DbSchema } from "@usenullish/nullish-schema/db";
import { type Records, RecordsSchema } from "@usenullish/nullish-schema/records";
import { asc, eq } from "drizzle-orm";
import { assertArrayAtLeastOne } from "@usenullish/nullish-common";

type Invoice = Records["Billing"]["Invoices"]["Select"];

type Line = Records["Billing"]["Lines"]["Select"];
type Lines = Line[];
type InsertLine = Records["Billing"]["Lines"]["Insert"];

// TODO: rename getLines
export const listLines = async ({
  tx,
  invoiceId,
}: {
  tx: Tx;
  invoiceId: Invoice["id"];
}): Promise<Lines> => {
  const lines = await selectMany({
    tx,
    table: DbSchema.Billing.Invoices.LinesSchema,
    schema: RecordsSchema.Billing.InvoicesSchema.SelectLinesSchema,
    where: eq(DbSchema.Billing.Invoices.LinesSchema.invoiceId, invoiceId),
  });

  assertArrayAtLeastOne(lines);

  return lines;
};

// TODO: rename listLines
export const listLinesByCreation = async ({
  tx,
  invoiceId,
}: {
  tx: Tx;
  invoiceId: Invoice["id"];
}): Promise<Lines> =>
  await selectMany({
    tx,
    table: DbSchema.Billing.Invoices.LinesSchema,
    schema: RecordsSchema.Billing.InvoicesSchema.SelectLinesSchema,
    where: eq(DbSchema.Billing.Invoices.LinesSchema.invoiceId, invoiceId),
    orderBy: [asc(DbSchema.Billing.Invoices.LinesSchema.createdAt)],
  });

export const insertLines = async ({
  tx,
  invoice: { id: invoiceId, organizationId, createdAt },
  values,
}: {
  tx: Tx;
  invoice: Pick<Invoice, "id" | "organizationId" | "createdAt">;
  values: [InsertLine, ...InsertLine[]];
}): Promise<Lines> =>
  await insertMany({
    tx,
    table: DbSchema.Billing.Invoices.LinesSchema,
    // The lines are listed by creation date, which would be the same for all those of a transaction.
    values: values.map((line, index) => ({
      ...line,
      organizationId,
      invoiceId,
      createdAt: new Date(createdAt.getTime() + index),
    })),
    returningSchema: RecordsSchema.Billing.InvoicesSchema.SelectLinesSchema,
  });
