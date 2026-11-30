import { describe } from "bun:test";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import { DocumentType } from "@usenullish/nullish-schema/db";
import { DocumentTemplatesHandlers } from "../../../src/api/resources/_organizations+document-templates";
import { createDocumentTemplate } from "../../../../engine/tests/_test-utils";
import { ResourceTest, testCreate, testDelete, testGet, testList, testUpdate } from "./_test-utils";

describe("organization document templates", () => {
  const context = ResourceTest.init({ resource: DocumentTemplatesHandlers });

  const childPath = (organizationId: string): string =>
    `/organizations/${organizationId}/billing/document-templates`;

  const seed = (organizationId: string): Promise<string> =>
    createDocumentTemplate(context.db, organizationId);

  const {
    GetDocumentTemplatesResponseSchema: listSchema,
    GetDocumentTemplateResponseSchema: schema,
  } = ApiSchema.DocumentTemplates;

  const item = {
    context,
    schema,
    rootPath: "/billing/document-templates",
    resourceKey: "template",
    seed,
  };

  testList({ context, schema: listSchema, childPath, seed });

  testGet(item);

  testCreate({
    context,
    schemas: { list: listSchema, item: schema },
    childPath,
    resourceKey: "template",
    values: async () => ({ type: DocumentType.INVOICE, name: "New template" }),
    invalid: { type: "unknown" },
  });

  testUpdate({ ...item, values: async () => ({ name: "Renamed template" }) });

  testDelete(item);
});
