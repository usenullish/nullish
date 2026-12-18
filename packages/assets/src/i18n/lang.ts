import * as z from "zod";

export const LexiconLanguagesSchema = z.enum(["en", "fr", "de", "it"]);
export type LexiconLanguages = z.infer<typeof LexiconLanguagesSchema>;
