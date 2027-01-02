import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { drizzle } from "drizzle-orm/bun-sql";
import { envDbUrl } from "@usenullish/nullish-env";
import { assertNonNullish } from "@usenullish/nullish-common";
import { DbSchema, DocumentType } from "@usenullish/nullish-schema/db";
import { causeMessage, createOrganization, resetDb, seedUsers } from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const documentTemplates = DbSchema.Core.Documents.DocumentTemplatesSchema;
const templateContents = DbSchema.Core.Documents.TemplateContentsSchema;

const MAX_LENGTH = 262144;

describe("template_contents_html_max_length", () => {
  let organizationId: string;
  let templateId: string;

  const insertContent = (html: string) =>
    db
      .insert(templateContents)
      .values({ organizationId, templateId, language: "en", html })
      .returning();

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  beforeEach(async () => {
    organizationId = await createOrganization(db);

    const [template] = await db
      .insert(documentTemplates)
      .values({ organizationId, type: DocumentType.INVOICE, name: crypto.randomUUID() })
      .returning();
    assertNonNullish(template);
    templateId = template.id;
  });

  test("accepts a content as long as the limit", async () => {
    const [row] = await insertContent("a".repeat(MAX_LENGTH));

    expect(row?.html).toHaveLength(MAX_LENGTH);
  });

  test("rejects a content longer than the limit", async () => {
    const error = await insertContent("a".repeat(MAX_LENGTH + 1)).catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("template_contents_html_max_length");
  });
});
