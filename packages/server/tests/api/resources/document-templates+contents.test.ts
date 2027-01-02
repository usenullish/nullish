import { describe, expect, test } from "bun:test";
import { ApiSchema, CommonSchema } from "@usenullish/nullish-schema/server";
import { UniqueConstraint } from "@usenullish/nullish-schema/db";
import { TemplateContentsHandlers } from "../../../src/api/resources/_document-templates+contents";
import {
  createDocumentTemplate,
  createTemplateContent,
} from "../../../../engine/tests/_test-utils";
import { ResourceTest, testCreate, testDelete, testGet, testList, testUpdate } from "./_test-utils";

describe("document template contents", () => {
  const context = ResourceTest.init({ resource: TemplateContentsHandlers });

  const childPath = (templateId: string): string => `/document-templates/${templateId}/contents`;

  const parent = (): Promise<string> => createDocumentTemplate(context.db, context.organizationId);
  const seed = (templateId: string): Promise<string> =>
    createTemplateContent(context.db, { templateId });

  const {
    GetTemplateContentsResponseSchema: listSchema,
    GetTemplateContentResponseSchema: schema,
  } = ApiSchema.TemplateContents;

  const item = {
    context,
    schema,
    rootPath: "/billing/template-contents",
    resourceKey: "content",
    parent,
    seed,
  };

  testList({ context, schema: listSchema, childPath, parent, seed });

  testGet(item);

  testCreate({
    context,
    schemas: { list: listSchema, item: schema },
    childPath,
    resourceKey: "content",
    parent,
    values: async () => ({ language: "fr", html: "<html><body>Facture</body></html>" }),
    invalid: { language: "unknown" },
  });

  testUpdate({
    ...item,
    values: async () => ({ html: "<html><body>Updated</body></html>" }),
  });

  testDelete(item);

  test("refuses a second content in the same language", async () => {
    const templateId = await parent();
    await seed(templateId);

    const response = await context.request({
      path: childPath(templateId),
      method: "POST",
      user: context.owner,
      body: { language: "en", html: "<html><body>Again</body></html>" },
    });

    expect(response.status).toBe(422);

    const { constraint } = CommonSchema.Error.ErrorSchema.parse(await response.json());

    expect(constraint).toBe(UniqueConstraint.TEMPLATE_CONTENTS_TEMPLATE_LANGUAGE_UQ);
    expect(context.consoleError).toHaveBeenCalled();
  });
});
