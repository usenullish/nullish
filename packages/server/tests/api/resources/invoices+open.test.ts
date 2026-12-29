import { describe, expect, test } from "bun:test";
import { ApiSchema, CommonSchema, ErrorCode } from "@usenullish/nullish-schema/server";
import { InvoiceStatus } from "@usenullish/nullish-schema/db";
import { InvoicesOpenHandlers } from "../../../src/api/resources/_invoices+open";
import {
  createDraftInvoiceWithLine,
  createOpenInvoice,
  invoiceStatus,
  ResourceTest,
  testInvoiceAction,
  testStreamId,
} from "./_test-utils";

describe("invoice open", () => {
  const context = ResourceTest.init({ resource: InvoicesOpenHandlers });

  const seed = (): Promise<string> =>
    createDraftInvoiceWithLine({ db: context.db, organizationId: context.organizationId });

  const open = (invoiceId: string): Promise<Response> =>
    context.request({
      path: `/billing/invoices/${invoiceId}/open`,
      method: "POST",
      user: context.owner,
    });

  testInvoiceAction({ context, action: "open", seed });

  test("opens a draft invoice and assigns its number", async () => {
    const invoiceId = await seed();

    const response = await open(invoiceId);

    expect(response.status).toBe(200);

    const { invoice } = ApiSchema.InvoicesOpen.OpenInvoiceResponseSchema.parse(
      await response.json(),
    );

    expect(invoice.id).toBe(invoiceId);
    expect(invoice.status).toBe(InvoiceStatus.OPEN);
    expect(invoice.number).not.toBeNull();
    expect(await invoiceStatus({ context, invoiceId })).toBe(InvoiceStatus.OPEN);
  });

  test("answers 422 with the reason for an invoice that is not a draft", async () => {
    const invoiceId = await createOpenInvoice(context);

    const response = await open(invoiceId);

    expect(response.status).toBe(422);

    const { code, error } = CommonSchema.Error.ErrorSchema.parse(await response.json());

    expect(code).toBe(ErrorCode.REJECTED);
    expect(error).toBe(`Unexpected status: Invoice ${invoiceId} is open and not draft`);
    expect(context.consoleError).toHaveBeenCalled();
  });

  testStreamId({
    name: "opening an invoice",
    db: () => context.db,
    tables: ["invoices", "journal_entries"],
    seed: seed,
    request: ({ seeded: invoiceId, streamId }) =>
      context.request({
        path: `/billing/invoices/${invoiceId}/open`,
        method: "POST",
        user: context.owner,
        streamId,
      }),
  });
});
