import { describe, expect, test } from "bun:test";
import { nonNullish } from "@usenullish/nullish-common";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import { ClientType } from "@usenullish/nullish-schema/db";
import { PostgresChannel, STREAM_ID_HEADER } from "@usenullish/nullish-schema/events";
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

  describe("stream id", () => {
    const streamIdsNotifiedBy = async ({
      path,
      method,
      body,
      streamId,
    }: {
      path: string;
      method: "POST" | "PATCH" | "DELETE";
      body?: unknown;
      streamId?: string;
    }): Promise<unknown[]> => {
      const { $client: client } = context.db;

      const end = crypto.randomUUID();
      const payloads: string[] = [];
      const { promise: ended, resolve } = Promise.withResolvers<void>();

      const subscription = await client.listen(PostgresChannel.ORGANIZATION_CHANGES, (payload) => {
        if (payload === end) {
          resolve();
          return;
        }

        payloads.push(payload);
      });

      try {
        const response = await context.createApp().request(path, {
          method,
          headers: {
            Cookie: context.owner.cookie,
            ...(nonNullish(body) && { "Content-Type": "application/json" }),
            ...(nonNullish(streamId) && { [STREAM_ID_HEADER]: streamId }),
          },
          ...(nonNullish(body) && { body: JSON.stringify(body) }),
        });

        expect(response.ok).toBeTrue();

        await client.notify(PostgresChannel.ORGANIZATION_CHANGES, end);
        await ended;
      } finally {
        await subscription.unlisten();
      }

      return payloads.map((payload) => JSON.parse(payload).streamId);
    };

    const create = () => ({
      path: childPath(context.organizationId),
      method: "POST" as const,
      body: { type: ClientType.COMPANY, name: "New Client" },
    });

    test("notifies the stream creating a client", async () => {
      const streamId = crypto.randomUUID();

      expect(await streamIdsNotifiedBy({ ...create(), streamId })).toEqual([streamId]);
    });

    test("notifies the stream updating a client", async () => {
      const streamId = crypto.randomUUID();
      const id = await seed(context.organizationId);

      const response = await context.request({ path: `${rootPath}/${id}`, user: context.owner });
      const { client } = (await response.json()) as { client: { version: number } };

      expect(
        await streamIdsNotifiedBy({
          path: `${rootPath}/${id}`,
          method: "PATCH",
          body: { version: client.version, name: "Renamed Client" },
          streamId,
        }),
      ).toEqual([streamId]);
    });

    test("notifies the stream deleting a client", async () => {
      const streamId = crypto.randomUUID();
      const id = await seed(context.organizationId);

      expect(
        await streamIdsNotifiedBy({ path: `${rootPath}/${id}`, method: "DELETE", streamId }),
      ).toEqual([streamId]);
    });

    test("notifies no stream without the header", async () => {
      expect(await streamIdsNotifiedBy(create())).toEqual([null]);
    });

    test("creates the client and notifies no stream for an invalid header", async () => {
      expect(await streamIdsNotifiedBy({ ...create(), streamId: "invalid" })).toEqual([null]);
    });
  });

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
