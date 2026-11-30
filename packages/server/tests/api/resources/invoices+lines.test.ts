import { describe, expect, test } from "bun:test";
import { ApiSchema, CommonSchema, ErrorCode } from "@usenullish/nullish-schema/server";
import { InvoiceLineType } from "@usenullish/nullish-schema/db";
import { LinesHandlers } from "../../../src/api/resources/_invoices+lines";
import { createClient, createDraftInvoice, createLine } from "../../../../engine/tests/_test-utils";
import {
  createOpenInvoice,
  ResourceTest,
  testCreate,
  testDelete,
  testGet,
  testList,
} from "./_test-utils";

describe("invoice lines", () => {
  const context = ResourceTest.init({ resource: LinesHandlers });

  const rootPath = "/billing/lines";
  const childPath = (invoiceId: string): string => `/billing/invoices/${invoiceId}/lines`;

  const parent = async (): Promise<string> => {
    const { db, organizationId } = context;
    const clientId = await createClient(db, organizationId);
    return await createDraftInvoice(db, { organizationId, clientId });
  };

  const seed = (invoiceId: string): Promise<string> => createLine(context.db, invoiceId);

  const { GetLinesResponseSchema: listSchema, GetLineResponseSchema: schema } = ApiSchema.Lines;

  const item = { context, schema, rootPath, resourceKey: "line", parent, seed };

  const values = {
    type: InvoiceLineType.ITEM,
    description: "Consulting",
    quantity: 2,
    unitPrice: { __bigint__: "15000" },
  };

  testList({ context, schema: listSchema, childPath, parent, seed });

  testGet(item);

  testCreate({
    context,
    schemas: { list: listSchema, item: schema },
    childPath,
    resourceKey: "line",
    parent,
    values: async () => values,
    invalid: { unitPrice: 15000 },
  });

  testDelete(item);

  test("refuses to update a line", async () => {
    const lineId = await seed(await parent());

    const response = await context.request({
      path: `${rootPath}/${lineId}`,
      method: "PATCH",
      user: context.owner,
      body: { type: InvoiceLineType.ITEM, unitPrice: { __bigint__: "1" } },
    });

    expect(response.status).toBe(422);

    const { code, error } = CommonSchema.Error.ErrorSchema.parse(await response.json());

    expect(code).toBe(ErrorCode.REJECTED);
    expect(error).toBe("Invoice-lines cannot be updated.");
    expect(context.consoleError).toHaveBeenCalled();
  });

  test("refuses to add a line to an open invoice", async () => {
    const invoiceId = await createOpenInvoice(context);

    const response = await context.request({
      path: childPath(invoiceId),
      method: "POST",
      user: context.owner,
      body: values,
    });

    expect(response.ok).toBeFalse();
    expect(context.consoleError).toHaveBeenCalled();
  });
});
