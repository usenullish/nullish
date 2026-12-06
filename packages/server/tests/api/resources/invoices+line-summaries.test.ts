import { describe, expect, test } from "bun:test";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import { InvoiceLineType } from "@usenullish/nullish-schema/db";
import { LineSummariesHandlers } from "../../../src/api/resources/_invoices+line-summaries";
import { createClient, createDraftInvoice, createLine } from "../../../../engine/tests/_test-utils";
import { ResourceTest, testList } from "./_test-utils";

describe("invoice line summaries", () => {
  const context = ResourceTest.init({ resource: LineSummariesHandlers });

  const childPath = (invoiceId: string): string => `/billing/invoices/${invoiceId}/line-summaries`;

  const parent = async (): Promise<string> => {
    const { db, organizationId } = context;
    const clientId = await createClient(db, organizationId);
    return await createDraftInvoice(db, { organizationId, clientId });
  };

  const seed = (invoiceId: string): Promise<string> => createLine(context.db, invoiceId);

  const { GetLineSummariesResponseSchema: listSchema } = ApiSchema.LineSummaries;

  testList({ context, schema: listSchema, childPath, parent, seed });

  test("lists the lines with their amount, negative for a discount", async () => {
    const invoiceId = await parent();
    await createLine(context.db, invoiceId, "Consulting", { quantity: 2.5, unitPrice: 1250n });
    await createLine(context.db, invoiceId, "Loyalty", {
      type: InvoiceLineType.DISCOUNT,
      unitPrice: 500n,
    });

    const response = await context.request({
      path: `${childPath(invoiceId)}?limit=100&offset=0&sort=createdAt&direction=asc`,
      user: context.owner,
    });

    expect(response.status).toBe(200);
    const { data } = listSchema.parse(await response.json());
    expect(data.map(({ description, amount }) => ({ description, amount }))).toEqual([
      { description: "Consulting", amount: 3125n },
      { description: "Loyalty", amount: -500n },
    ]);
  });
});
