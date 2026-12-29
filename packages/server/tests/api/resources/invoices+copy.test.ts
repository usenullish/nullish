import { describe, expect, test } from "bun:test";
import { eq } from "drizzle-orm";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import { DbSchema, InvoiceStatus } from "@usenullish/nullish-schema/db";
import { InvoicesCopyHandlers } from "../../../src/api/resources/_invoices+copy";
import { createClient } from "../../../../engine/tests/_test-utils";
import {
  createOpenInvoice,
  invoiceStatus,
  ResourceTest,
  testInvoiceAction,
  testStreamId,
} from "./_test-utils";

const lines = DbSchema.Billing.Invoices.LinesSchema;

describe("invoice copy", () => {
  const context = ResourceTest.init({ resource: InvoicesCopyHandlers });

  const body = ({ clientId }: { clientId: string }) => ({
    clientId,
    issueOn: { __date__: "2026-06-01" },
  });

  testInvoiceAction({
    context,
    action: "copy",
    seed: () => createOpenInvoice(context),
    body: body({ clientId: crypto.randomUUID() }),
  });

  test("copies an open invoice and its lines to a draft of another client", async () => {
    const { db, organizationId } = context;
    const invoiceId = await createOpenInvoice(context);
    const clientId = await createClient(db, organizationId);

    const response = await context.request({
      path: `/billing/invoices/${invoiceId}/copy`,
      method: "POST",
      user: context.owner,
      body: body({ clientId }),
    });

    expect(response.status).toBe(200);

    const { invoice } = ApiSchema.InvoicesCopy.CopyInvoiceResponseSchema.parse(
      await response.json(),
    );

    expect(invoice.id).not.toBe(invoiceId);
    expect(invoice.clientId).toBe(clientId);
    expect(invoice.status).toBe(InvoiceStatus.DRAFT);
    expect(invoice.issueOn).toEqual(new Date("2026-06-01"));
    expect(invoice.dueOn).toEqual(new Date("2026-07-01"));

    const copies = await db.select().from(lines).where(eq(lines.invoiceId, invoice.id));

    expect(copies.map(({ description }) => description)).toEqual(["Item line"]);
    expect(await invoiceStatus({ context, invoiceId })).toBe(InvoiceStatus.OPEN);
  });

  test("answers 400 without a client", async () => {
    const invoiceId = await createOpenInvoice(context);

    const response = await context.request({
      path: `/billing/invoices/${invoiceId}/copy`,
      method: "POST",
      user: context.owner,
      body: { issueOn: { __date__: "2026-06-01" } },
    });

    expect(response.status).toBe(400);
  });

  testStreamId({
    name: "copying an invoice",
    db: () => context.db,
    tables: ["invoices", "lines"],
    seed: async () => ({
      invoiceId: await createOpenInvoice(context),
      clientId: await createClient(context.db, context.organizationId),
    }),
    request: ({ seeded: { invoiceId, clientId }, streamId }) =>
      context.request({
        path: `/billing/invoices/${invoiceId}/copy`,
        method: "POST",
        user: context.owner,
        body: body({ clientId }),
        streamId,
      }),
  });
});
