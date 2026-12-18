import { describe } from "bun:test";
import { ContactType } from "@usenullish/nullish-schema/db";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import { OrganizationContactsHandlers } from "../../../src/api/resources/_organizations+contacts";
import { createOrganizationContact } from "../../../../engine/tests/_test-utils";
import { ResourceTest, testCreate, testDelete, testGet, testList, testUpdate } from "./_test-utils";

describe("organization contacts", () => {
  const context = ResourceTest.init({ resource: OrganizationContactsHandlers });

  const childPath = (organizationId: string): string => `/organizations/${organizationId}/contacts`;

  const seed = (organizationId: string): Promise<string> =>
    createOrganizationContact(context.db, organizationId);

  const {
    GetOrganizationContactsResponseSchema: listSchema,
    GetOrganizationContactResponseSchema: schema,
  } = ApiSchema.OrganizationContacts;

  const item = { context, schema, rootPath: "/contacts", resourceKey: "contact", seed };

  testList({ context, schema: listSchema, childPath, seed });

  testGet(item);

  testCreate({
    context,
    schemas: { list: listSchema, item: schema },
    childPath,
    resourceKey: "contact",
    values: async () => ({
      type: ContactType.PAYROLL,
      lastName: "Muster",
      firstName: "Alex",
      phone: "+41440000000",
    }),
    invalid: { lastName: " " },
  });

  testUpdate({ ...item, values: async () => ({ lastName: "Beispiel" }) });

  testDelete(item);
});
