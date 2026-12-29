import { describe, expect, test } from "bun:test";
import { ApiSchema, CommonSchema, ErrorCode } from "@usenullish/nullish-schema/server";
import { InvoiceStatus } from "@usenullish/nullish-schema/db";
import { InvoicesPayHandlers } from "../../../src/api/resources/_invoices+pay";
import {
  createDraftInvoiceWithLine,
  createOpenInvoice,
  invoiceStatus,
  ResourceTest,
  testInvoiceAction,
  testStreamId,
} from "./_test-utils";

describe("invoice pay", () => {
  const context = ResourceTest.init({ resource: InvoicesPayHandlers });

  const body = {
    amount: { __bigint__: "1000" },
    currency: "CHF",
    validOn: { __date__: "2026-02-01" },
  };

  const pay = ({
    invoiceId,
    values = {},
  }: {
    invoiceId: string;
    values?: Record<string, unknown>;
  }): Promise<Response> =>
    context.request({
      path: `/billing/invoices/${invoiceId}/pay`,
      method: "POST",
      user: context.owner,
      body: { ...body, ...values },
    });

  testInvoiceAction({ context, action: "pay", seed: () => createOpenInvoice(context), body });

  test("sets a fully paid invoice as paid", async () => {
    const invoiceId = await createOpenInvoice(context);

    const response = await pay({ invoiceId });

    expect(response.status).toBe(200);

    const { invoice } = ApiSchema.InvoicesPay.PayInvoiceResponseSchema.parse(await response.json());

    expect(invoice.id).toBe(invoiceId);
    expect(invoice.status).toBe(InvoiceStatus.PAID);
    expect(await invoiceStatus({ context, invoiceId })).toBe(InvoiceStatus.PAID);
  });

  test("keeps a partially paid invoice open", async () => {
    const invoiceId = await createOpenInvoice(context);

    const response = await pay({ invoiceId, values: { amount: { __bigint__: "400" } } });

    expect(response.status).toBe(200);
    expect(await invoiceStatus({ context, invoiceId })).toBe(InvoiceStatus.OPEN);
  });

  test("answers 400 for an amount that is not encoded", async () => {
    const invoiceId = await createOpenInvoice(context);

    const response = await pay({ invoiceId, values: { amount: "1000" } });

    expect(response.status).toBe(400);
    expect(await invoiceStatus({ context, invoiceId })).toBe(InvoiceStatus.OPEN);
  });

  test("answers 422 with the reason for a draft invoice", async () => {
    const { db, organizationId } = context;
    const invoiceId = await createDraftInvoiceWithLine({ db, organizationId });

    const response = await pay({ invoiceId });

    expect(response.status).toBe(422);

    const { code, error } = CommonSchema.Error.ErrorSchema.parse(await response.json());

    expect(code).toBe(ErrorCode.REJECTED);
    expect(error).toContain(`Invoice ${invoiceId} is draft`);
    expect(context.consoleError).toHaveBeenCalled();
  });

  testStreamId({
    name: "paying an invoice",
    db: () => context.db,
    tables: ["invoices", "journal_entries"],
    seed: () => createOpenInvoice(context),
    request: ({ seeded: invoiceId, streamId }) =>
      context.request({
        path: `/billing/invoices/${invoiceId}/pay`,
        method: "POST",
        user: context.owner,
        body,
        streamId,
      }),
  });
});
