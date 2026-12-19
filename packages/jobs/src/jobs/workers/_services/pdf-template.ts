import { assertNonNullish, type Result } from "@usenullish/nullish-common";
import type { DbAdminContext } from "@usenullish/nullish-db";
import { DbDocumentTemplates, DbTemplateContents } from "@usenullish/nullish-engine/core";
import type { DefaultTemplateLanguage } from "@usenullish/nullish-schema/db";
import type { JobsSchema } from "@usenullish/nullish-schema/jobs";
import type { Records } from "@usenullish/nullish-schema/records";
import type * as z from "zod";

type UserId = Records["Auth"]["Users"]["Select"]["id"];
type OrganizationId = Records["Core"]["DocumentTemplates"]["Select"]["organizationId"];
type Template = Pick<Records["Core"]["TemplateContents"]["Select"], "html" | "language">;

export class PdfTemplate {
  readonly #dbContext: DbAdminContext;
  readonly #userId: UserId;

  private constructor({ dbContext, userId }: { dbContext: DbAdminContext; userId: UserId }) {
    this.#dbContext = dbContext;
    this.#userId = userId;
  }

  static create(args: { dbContext: DbAdminContext; userId: UserId }): PdfTemplate {
    return new this(args);
  }

  async load({
    organizationId,
    template,
    defaultTemplates,
  }: {
    organizationId: OrganizationId;
    template: z.infer<typeof JobsSchema.TemplateSchema.PdfTemplateSchema>;
    defaultTemplates: Record<DefaultTemplateLanguage, Template["html"]>;
  }): Promise<Result<Template>> {
    if (template.type === "default") {
      const { language } = template;
      return { status: "success", result: { html: defaultTemplates[language], language } };
    }

    const { id } = template;

    const templateContentResult = await DbTemplateContents.create({
      userId: this.#userId,
      db: this.#dbContext.connection,
    }).find({ pKey: id });

    if (templateContentResult.status === "error") {
      return templateContentResult;
    }

    const { result: content } = templateContentResult;

    assertNonNullish(
      content,
      `Unexpected error while preparing PDF: Template content (ID ${id}) not found.`,
    );

    // We load the document as well to ensure the template belongs to the organization
    const templateDocumentResult = await DbDocumentTemplates.create({
      userId: this.#userId,
      db: this.#dbContext.connection,
    }).find({ pKey: content.templateId });

    if (templateDocumentResult.status === "error") {
      return templateDocumentResult;
    }

    const { result: document } = templateDocumentResult;

    assertNonNullish(
      document,
      `Unexpected error while preparing PDF: Document for template (ID ${content.templateId}) not found.`,
    );

    if (document.organizationId !== organizationId) {
      throw new Error(
        `Unexpected error while preparing PDF: Template (ID ${content.templateId}) does not belong to the organization (ID ${organizationId}).`,
      );
    }

    return { status: "success", result: { html: content.html, language: content.language } };
  }
}
