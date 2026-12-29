import { describe, expect, test } from "bun:test";
import { ApiSchema, CommonSchema, ErrorCode } from "@usenullish/nullish-schema/server";
import { InvoiceStatus } from "@usenullish/nullish-schema/db";
import { InvoicesUncollectibleHandlers } from "../../../src/api/resources/_invoices+uncollectible";
import {
  createDraftInvoiceWithLine,
  createOpenInvoice,
  invoiceStatus,
  ResourceTest,
  testInvoiceAction,
  testStreamId,
} from "./_test-utils";

describe("invoice uncollectible", () => {
  const context = ResourceTest.init({ resource: InvoicesUncollectibleHandlers });

  const body = { validOn: { __date__: "2026-02-01" } };

  const writeOff = (invoiceId: string): Promise<Response> =>
    context.request({
      path: `/billing/invoices/${invoiceId}/uncollectible`,
      method: "POST",
      user: context.owner,
      body,
    });

  testInvoiceAction({
    context,
    action: "uncollectible",
    seed: () => createOpenInvoice(context),
    body,
  });

  test("writes off an open invoice", async () => {
    const invoiceId = await createOpenInvoice(context);

    const response = await writeOff(invoiceId);

    expect(response.status).toBe(200);

    const { invoice } = ApiSchema.InvoicesUncollectible.UncollectibleInvoiceResponseSchema.parse(
      await response.json(),
    );

    expect(invoice.id).toBe(invoiceId);
    expect(invoice.status).toBe(InvoiceStatus.UNCOLLECTIBLE);
    expect(await invoiceStatus({ context, invoiceId })).toBe(InvoiceStatus.UNCOLLECTIBLE);
  });

  test("answers 422 with the reason for a draft invoice", async () => {
    const { db, organizationId } = context;
    const invoiceId = await createDraftInvoiceWithLine({ db, organizationId });

    const response = await writeOff(invoiceId);

    expect(response.status).toBe(422);

    const { code, error } = CommonSchema.Error.ErrorSchema.parse(await response.json());

    expect(code).toBe(ErrorCode.REJECTED);
    expect(error).toContain(`Invoice ${invoiceId} is draft`);
    expect(context.consoleError).toHaveBeenCalled();
  });

  testStreamId({
    name: "writing off an invoice",
    db: () => context.db,
    tables: ["invoices", "journal_entries"],
    seed: () => createOpenInvoice(context),
    request: ({ seeded: invoiceId, streamId }) =>
      context.request({
        path: `/billing/invoices/${invoiceId}/uncollectible`,
        method: "POST",
        user: context.owner,
        body,
        streamId,
      }),
  });
});
