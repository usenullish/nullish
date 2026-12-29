import type { LoaderFunctionArgs } from "react-router";
import { PreferenceCookie } from "~/kit/utils/preference-cookie.utils";
import { type Languages, LanguagesSchema } from "~/kit/i18n/lang";
import { type I18nState, loadLanguage } from "~/kit/i18n/i18n.loaders";
import { preferredLanguage, type Result, tryCatch } from "@usenullish/nullish-common";

const languageCookie = PreferenceCookie.create({ name: "nullish-lang", schema: LanguagesSchema });

export const initI18n = async ({ request }: LoaderFunctionArgs): Promise<I18nState> => {
  const lang =
    (await languageCookie.read({ request })) ??
    preferredLanguage({ request, languages: LanguagesSchema }) ??
    "en";

  return await loadLanguage({ lang });
};

const applyLang = ({ lang }: { lang: Languages }) => {
  const { documentElement } = document;
  documentElement.setAttribute("lang", lang);
};

const saveLang = async ({ lang }: { lang: Languages }) => {
  await languageCookie.save(lang);
};

export const switchLang = async (args: { lang: Languages }): Promise<Result<I18nState>> => {
  return await tryCatch(async () => {
    const i18n = await loadLanguage(args);
    await saveLang(args);
    applyLang(args);
    return i18n;
  });
};
