import { describe, expect, test } from "bun:test";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import { InvoiceStatus } from "@usenullish/nullish-schema/db";
import { InvoicesHandlers } from "../../../src/api/resources/_organizations+invoices";
import { createClient, createDraftInvoice } from "../../../../engine/tests/_test-utils";
import {
  createOpenInvoice,
  invoiceStatus,
  ResourceTest,
  testCreate,
  testDelete,
  testGet,
  testList,
  testUpdate,
} from "./_test-utils";

describe("organization invoices", () => {
  const context = ResourceTest.init({ resource: InvoicesHandlers });

  const rootPath = "/billing/invoices";
  const childPath = (organizationId: string): string =>
    `/organizations/${organizationId}/billing/invoices`;

  const seed = async (organizationId: string): Promise<string> => {
    const clientId = await createClient(context.db, organizationId);
    return await createDraftInvoice(context.db, { organizationId, clientId });
  };

  const { GetInvoicesResponseSchema: listSchema, GetInvoiceResponseSchema: schema } =
    ApiSchema.Invoices;

  const item = { context, schema, rootPath, resourceKey: "invoice", seed };

  testList({ context, schema: listSchema, childPath, seed });

  testGet(item);

  testCreate({
    context,
    schemas: { list: listSchema, item: schema },
    childPath,
    resourceKey: "invoice",
    values: async (organizationId) => ({
      clientId: await createClient(context.db, organizationId),
      issueOn: { __date__: "2026-01-01" },
      dueOn: { __date__: "2026-01-31" },
      currency: "CHF",
    }),
    invalid: { issueOn: "2026-01-01" },
  });

  testUpdate({ ...item, values: async () => ({ dueOn: { __date__: "2026-12-31" } }) });

  testDelete(item);

  test("creates an invoice as a draft without a number", async () => {
    const { db, organizationId, owner } = context;

    const response = await context.request({
      path: childPath(organizationId),
      method: "POST",
      user: owner,
      body: {
        clientId: await createClient(db, organizationId),
        issueOn: { __date__: "2026-01-01" },
        dueOn: null,
        currency: "CHF",
      },
    });

    const { invoice } = ApiSchema.Invoices.CreateInvoiceResponseSchema.parse(await response.json());

    expect(invoice.status).toBe(InvoiceStatus.DRAFT);
    expect(invoice.number).toBeNull();
  });

  test("does not change the status through an update", async () => {
    const invoiceId = await seed(context.organizationId);

    await context.request({
      path: `${rootPath}/${invoiceId}`,
      method: "PATCH",
      user: context.owner,
      body: { version: 1, status: InvoiceStatus.PAID },
    });

    expect(await invoiceStatus({ context, invoiceId })).toBe(InvoiceStatus.DRAFT);
  });

  test("refuses to delete an open invoice", async () => {
    const invoiceId = await createOpenInvoice(context);

    const response = await context.request({
      path: `${rootPath}/${invoiceId}`,
      method: "DELETE",
      user: context.owner,
    });

    expect(response.ok).toBeFalse();
    expect(context.consoleError).toHaveBeenCalled();
    expect(await invoiceStatus({ context, invoiceId })).toBe(InvoiceStatus.OPEN);
  });
});
