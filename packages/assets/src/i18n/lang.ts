import * as z from "zod";

export const SharedLanguagesSchema = z.enum(["en", "fr", "de", "it"]);
export type SharedLanguages = z.infer<typeof SharedLanguagesSchema>;
