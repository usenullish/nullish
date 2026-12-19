import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { envDbUrl } from "@usenullish/nullish-env";
import { DefaultTemplateLanguage } from "@usenullish/nullish-schema/db";
import { withDbContext } from "../../../../src/_db";
import { PdfTemplate } from "../../../../src/jobs/workers/_services/pdf-template";
import {
  createOrganization,
  createTemplate,
  resetDb,
  seedUser,
  TEST_OTHER_USER_ID,
  TEST_USER_ID,
} from "../../../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

type LoadArgs = Parameters<PdfTemplate["load"]>[0];

describe("PdfTemplate", () => {
  const defaultTemplates = {
    de: "default de",
    en: "default en",
    fr: "default fr",
    it: "default it",
  };
  const html = "<html><body>Custom</body></html>";

  let organizationId: string;
  let contentId: string;

  beforeAll(async () => {
    await resetDb({ db });
    await seedUser({ db });
    await seedUser({ db, userId: TEST_OTHER_USER_ID });

    organizationId = await createOrganization({ db, withAddress: false });
    contentId = await createTemplate({ db, organizationId, language: "es", html });
  });

  afterAll(async () => {
    await resetDb({ db });
    await client.close();
  });

  const load = ({
    template,
    userId = TEST_USER_ID,
  }: Pick<LoadArgs, "template"> & { userId?: string }) =>
    withDbContext((dbContext) =>
      PdfTemplate.create({ dbContext, userId }).load({
        template,
        organizationId,
        defaultTemplates,
      }),
    );

  test.each(Object.values(DefaultTemplateLanguage))(
    "returns the default template in %s",
    async (language) => {
      expect(await load({ template: { type: "default", language } })).toEqual({
        status: "success",
        result: { html: defaultTemplates[language], language },
      });
    },
  );

  test("returns the HTML and the language of a custom template", async () => {
    expect(await load({ template: { type: "custom", id: contentId } })).toEqual({
      status: "success",
      result: { html, language: "es" },
    });
  });

  test("throws when the template content does not exist", async () => {
    const id = crypto.randomUUID();

    await expect(load({ template: { type: "custom", id } })).rejects.toThrow(
      `Template content (ID ${id}) not found`,
    );
  });

  test("throws for a user outside the organization", async () => {
    await expect(
      load({ template: { type: "custom", id: contentId }, userId: TEST_OTHER_USER_ID }),
    ).rejects.toThrow(`Template content (ID ${contentId}) not found`);
  });

  test("throws when the template belongs to another organization", async () => {
    const otherOrganizationId = await createOrganization({ db, withAddress: false });
    const id = await createTemplate({ db, organizationId: otherOrganizationId });

    await expect(load({ template: { type: "custom", id } })).rejects.toThrow(
      `does not belong to the organization (ID ${organizationId})`,
    );
  });
});
