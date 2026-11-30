import { describe } from "bun:test";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import { ContactsHandlers } from "../../../src/api/resources/_clients+contacts";
import { createClient, createContact } from "../../../../engine/tests/_test-utils";
import { ResourceTest, testCreate, testDelete, testGet, testList, testUpdate } from "./_test-utils";

describe("client contacts", () => {
  const context = ResourceTest.init({ resource: ContactsHandlers });

  const childPath = (clientId: string): string => `/billing/clients/${clientId}/contacts`;

  const parent = (): Promise<string> => createClient(context.db, context.organizationId);
  const seed = (clientId: string): Promise<string> => createContact(context.db, clientId);

  const { GetContactsResponseSchema: listSchema, GetContactResponseSchema: schema } =
    ApiSchema.Contacts;

  const item = {
    context,
    schema,
    rootPath: "/billing/contacts",
    resourceKey: "contact",
    parent,
    seed,
  };

  testList({ context, schema: listSchema, childPath, parent, seed });

  testGet(item);

  testCreate({
    context,
    schemas: { list: listSchema, item: schema },
    childPath,
    resourceKey: "contact",
    parent,
    values: async () => ({ lastName: "Muster", firstName: "Alex", email: "alex@muster.ch" }),
    invalid: { email: "not-an-email" },
  });

  testUpdate({ ...item, values: async () => ({ lastName: "Beispiel" }) });

  testDelete(item);
});
