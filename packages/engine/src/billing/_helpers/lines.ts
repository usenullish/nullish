import type { SelectManyFilterArgs, Tx } from "@usenullish/nullish-db";
import { isNullish, type Option } from "@usenullish/nullish-common";
import { insertMany, selectAll, selectMany } from "@usenullish/nullish-db";
import { DbSchema } from "@usenullish/nullish-schema/db";
import { type Records, RecordsSchema } from "@usenullish/nullish-schema/records";
import { and, asc, eq, type SQL } from "drizzle-orm";
import { assertArrayAtLeastOne } from "@usenullish/nullish-common";

type Invoice = Records["Billing"]["Invoices"]["Select"];

type Line = Records["Billing"]["Lines"]["Select"];
type Lines = Line[];
type InsertLine = Records["Billing"]["Lines"]["Insert"];
type FilterLines = Records["Billing"]["Lines"]["Filter"];

export const getLines = async ({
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

const selectLines = async ({
  tx,
  invoiceId,
  where,
  ...queryArgs
}: {
  tx: Tx;
  invoiceId: Invoice["id"];
  where?: SQL;
} & SelectManyFilterArgs): Promise<Lines> =>
  await selectMany({
    tx,
    table: DbSchema.Billing.Invoices.LinesSchema,
    schema: RecordsSchema.Billing.InvoicesSchema.SelectLinesSchema,
    where: and(eq(DbSchema.Billing.Invoices.LinesSchema.invoiceId, invoiceId), where),
    ...queryArgs,
  });

export const listAllLines = async ({
  tx,
  invoiceId,
}: {
  tx: Tx;
  invoiceId: Invoice["id"];
}): Promise<Lines> =>
  await selectAll({
    tx,
    table: DbSchema.Billing.Invoices.LinesSchema,
    schema: RecordsSchema.Billing.InvoicesSchema.SelectLinesSchema,
    where: eq(DbSchema.Billing.Invoices.LinesSchema.invoiceId, invoiceId),
    orderBy: [asc(DbSchema.Billing.Invoices.LinesSchema.createdAt)],
  });

// TODO: rename to listLines
export const listLinesWithFilters = async ({
  filters,
  ...rest
}: {
  tx: Tx;
  invoiceId: Invoice["id"];
  filters: Option<FilterLines>;
} & Required<SelectManyFilterArgs>): Promise<Lines> =>
  await selectLines({
    ...rest,
    where: isNullish(filters?.type)
      ? undefined
      : eq(DbSchema.Billing.Invoices.LinesSchema.type, filters.type),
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
