import en from "./_assets/en.json";
import { type I18nShared, I18nSharedSchema } from "./i18n";
import type { SharedLanguages } from "./lang";

const enI18n = (): I18nShared => I18nSharedSchema.parse(en);

const frI18n = async (): Promise<I18nShared> =>
  I18nSharedSchema.parse((await import("./_assets/fr.json")).default);

const deI18n = async (): Promise<I18nShared> =>
  I18nSharedSchema.parse((await import("./_assets/de.json")).default);

const itI18n = async (): Promise<I18nShared> =>
  I18nSharedSchema.parse((await import("./_assets/it.json")).default);

export const loadSharedLanguage = ({ lang }: { lang: SharedLanguages }): Promise<I18nShared> => {
  switch (lang) {
    case "fr":
      return frI18n();
    case "de":
      return deI18n();
    case "it":
      return itI18n();
    default:
      return Promise.resolve(enI18n());
  }
};
