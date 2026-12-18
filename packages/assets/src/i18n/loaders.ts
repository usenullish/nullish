import en from "./_assets/en.json";
import { type I18nLexicon, I18nLexiconSchema } from "./i18n";
import type { LexiconLanguages } from "./lang";

export const enLexiconI18n = (): I18nLexicon => I18nLexiconSchema.parse(en);

const frI18n = async (): Promise<I18nLexicon> =>
  I18nLexiconSchema.parse((await import("./_assets/fr.json")).default);

const deI18n = async (): Promise<I18nLexicon> =>
  I18nLexiconSchema.parse((await import("./_assets/de.json")).default);

const itI18n = async (): Promise<I18nLexicon> =>
  I18nLexiconSchema.parse((await import("./_assets/it.json")).default);

export const loadLexiconLanguage = ({ lang }: { lang: LexiconLanguages }): Promise<I18nLexicon> => {
  switch (lang) {
    case "fr":
      return frI18n();
    case "de":
      return deI18n();
    case "it":
      return itI18n();
    default:
      return Promise.resolve(enLexiconI18n());
  }
};
