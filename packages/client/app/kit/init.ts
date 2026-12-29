import type { LoaderFunctionArgs } from "react-router";
import { type Nullish, tryCatch } from "@usenullish/nullish-common";
import { initTheme, type Theme } from "~/kit/theme/theme.services";
import { initI18n } from "~/kit/i18n/i18n.services";
import { enI18n, type I18nState } from "~/kit/i18n/i18n.loaders";
import { DEFAULT_NO_PRIVACY, initPrivacy, type Privacy } from "~/kit/privacy/privacy.services";
import {
  DEFAULT_SIDEBAR_STATE,
  initSidebarState,
  type SidebarState,
} from "~/kit/sidebar/sidebar.services";
import { Environment, initEnvironment } from "~/kit/environment/environment.services";
import { initLegal, type Legal } from "~/kit/legal/legal.services";
import { DEFAULT_METADATA, initMetadata, type Metadata } from "~/kit/meta/meta.services";

interface Kit {
  theme: Theme;
  i18n: I18nState;
  privacy: Privacy;
  sidebarState: SidebarState;
  environment: Nullish<Environment>;
  legal: Nullish<Legal>;
  metadata: Metadata;
}

export const DEFAULT_KIT: Kit = {
  theme: "system",
  i18n: enI18n(),
  privacy: DEFAULT_NO_PRIVACY,
  sidebarState: DEFAULT_SIDEBAR_STATE,
  environment: undefined,
  legal: undefined,
  metadata: DEFAULT_METADATA,
};

export const initKit = async (args: LoaderFunctionArgs): Promise<Kit> => {
  const result = await tryCatch(async () => {
    const [theme, i18n, privacy, sidebarState, environment, legal, metadata] = await Promise.all([
      initTheme(args),
      initI18n(args),
      initPrivacy(args),
      initSidebarState(args),
      initEnvironment(),
      initLegal(),
      Promise.resolve(initMetadata(args)),
    ]);
    return { theme, i18n, privacy, sidebarState, environment, legal, metadata };
  });

  // For simplicity reason and to not block the experience we fallback to defaults
  // instead of showing user errors right from the start given that loading languages and theme
  // should most probably work out.
  if (result.status === "error") {
    console.error(result.err);

    return DEFAULT_KIT;
  }

  return result.result;
};
