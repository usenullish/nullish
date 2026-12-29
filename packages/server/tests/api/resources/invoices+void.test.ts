import { describe, expect, test } from "bun:test";
import { ApiSchema, CommonSchema, ErrorCode } from "@usenullish/nullish-schema/server";
import { InvoiceStatus } from "@usenullish/nullish-schema/db";
import { InvoicesVoidHandlers } from "../../../src/api/resources/_invoices+void";
import {
  createDraftInvoiceWithLine,
  createOpenInvoice,
  invoiceStatus,
  ResourceTest,
  testInvoiceAction,
  testStreamId,
} from "./_test-utils";

describe("invoice void", () => {
  const context = ResourceTest.init({ resource: InvoicesVoidHandlers });

  const body = { validOn: { __date__: "2026-02-01" } };

  const voidInvoice = (invoiceId: string): Promise<Response> =>
    context.request({
      path: `/billing/invoices/${invoiceId}/void`,
      method: "POST",
      user: context.owner,
      body,
    });

  testInvoiceAction({ context, action: "void", seed: () => createOpenInvoice(context), body });

  test("voids an open invoice", async () => {
    const invoiceId = await createOpenInvoice(context);

    const response = await voidInvoice(invoiceId);

    expect(response.status).toBe(200);

    const { invoice } = ApiSchema.InvoicesVoid.VoidInvoiceResponseSchema.parse(
      await response.json(),
    );

    expect(invoice.id).toBe(invoiceId);
    expect(invoice.status).toBe(InvoiceStatus.VOID);
    expect(await invoiceStatus({ context, invoiceId })).toBe(InvoiceStatus.VOID);
  });

  test("answers 422 with the reason for a draft invoice", async () => {
    const { db, organizationId } = context;
    const invoiceId = await createDraftInvoiceWithLine({ db, organizationId });

    const response = await voidInvoice(invoiceId);

    expect(response.status).toBe(422);

    const { code, error } = CommonSchema.Error.ErrorSchema.parse(await response.json());

    expect(code).toBe(ErrorCode.REJECTED);
    expect(error).toBe(`Unexpected status: Invoice ${invoiceId} is draft and not open`);
    expect(context.consoleError).toHaveBeenCalled();
  });

  testStreamId({
    name: "voiding an invoice",
    db: () => context.db,
    tables: ["invoices", "journal_entries"],
    seed: () => createOpenInvoice(context),
    request: ({ seeded: invoiceId, streamId }) =>
      context.request({
        path: `/billing/invoices/${invoiceId}/void`,
        method: "POST",
        user: context.owner,
        body,
        streamId,
      }),
  });
});
