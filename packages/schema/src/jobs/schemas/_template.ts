import { SelectTemplateContentsSchema } from "../../records/schemas/core/documents";
import * as z from "zod";
import { DefaultTemplateLanguage } from "../../db/constants/documents";

export const PdfTemplateSchema = z
  .discriminatedUnion("type", [
    z.strictObject({
      type: z.literal("custom"),
      id: SelectTemplateContentsSchema.shape.id.describe(
        "The ID of the document template content to print, which sets the template and the language of the document",
      ),
    }),
    z.strictObject({
      type: z.literal("default"),
      language: z
        .enum(DefaultTemplateLanguage)
        .describe("The language of the default template provided by Nullish"),
    }),
  ])
  .describe(
    "The template to print: a template content of the organization, or the default template in a language",
  );
