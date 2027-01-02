import { describe, expect, test } from "bun:test";
import { ApiSchema, CommonSchema } from "@usenullish/nullish-schema/server";
import { DocumentType, UniqueConstraint } from "@usenullish/nullish-schema/db";
import { DocumentTemplatesHandlers } from "../../../src/api/resources/_organizations+document-templates";
import { createDocumentTemplate } from "../../../../engine/tests/_test-utils";
import { ResourceTest, testCreate, testDelete, testGet, testList, testUpdate } from "./_test-utils";

describe("organization document templates", () => {
  const context = ResourceTest.init({ resource: DocumentTemplatesHandlers });

  const childPath = (organizationId: string): string =>
    `/organizations/${organizationId}/document-templates`;

  const seed = (organizationId: string): Promise<string> =>
    createDocumentTemplate(context.db, organizationId);

  const {
    GetDocumentTemplatesResponseSchema: listSchema,
    GetDocumentTemplateResponseSchema: schema,
  } = ApiSchema.DocumentTemplates;

  const item = {
    context,
    schema,
    rootPath: "/document-templates",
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

  test("refuses a second template with the same name", async () => {
    await createDocumentTemplate(context.db, context.organizationId, "Twice");

    const response = await context.request({
      path: childPath(context.organizationId),
      method: "POST",
      user: context.owner,
      body: { type: DocumentType.INVOICE, name: "Twice" },
    });

    expect(response.status).toBe(422);

    const { constraint } = CommonSchema.Error.ErrorSchema.parse(await response.json());

    expect(constraint).toBe(UniqueConstraint.DOCUMENT_TEMPLATES_ORG_TYPE_NAME_UQ);
    expect(context.consoleError).toHaveBeenCalled();
  });
});
