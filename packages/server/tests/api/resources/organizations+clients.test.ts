import { describe, expect, test } from "bun:test";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import { ClientType } from "@usenullish/nullish-schema/db";
import { ClientsHandlers } from "../../../src/api/resources/_organizations+clients";
import { createClient, createDraftInvoice } from "../../../../engine/tests/_test-utils";
import { ResourceTest, testCreate, testDelete, testGet, testList, testUpdate } from "./_test-utils";

describe("organization clients", () => {
  const context = ResourceTest.init({ resource: ClientsHandlers });

  const rootPath = "/billing/clients";
  const childPath = (organizationId: string): string =>
    `/organizations/${organizationId}/billing/clients`;

  const seed = (organizationId: string): Promise<string> =>
    createClient(context.db, organizationId);

  const { GetClientsResponseSchema: listSchema, GetClientResponseSchema: schema } =
    ApiSchema.Clients;

  const item = { context, schema, rootPath, resourceKey: "client", seed };

  testList({ context, schema: listSchema, childPath, seed });

  testGet(item);

  testCreate({
    context,
    schemas: { list: listSchema, item: schema },
    childPath,
    resourceKey: "client",
    values: async () => ({
      type: ClientType.COMPANY,
      name: "New Client",
      website: "https://example.com",
    }),
    invalid: { website: "http://example.com" },
  });

  testUpdate({ ...item, values: async () => ({ name: "Renamed Client" }) });

  testDelete(item);

  test("refuses to delete a client with invoices", async () => {
    const { db, organizationId } = context;
    const clientId = await createClient(db, organizationId);
    await createDraftInvoice(db, { organizationId, clientId });

    const response = await context.request({
      path: `${rootPath}/${clientId}`,
      method: "DELETE",
      user: context.owner,
    });

    expect(response.status).toBe(500);
    expect(context.consoleError).toHaveBeenCalled();
  });
});
