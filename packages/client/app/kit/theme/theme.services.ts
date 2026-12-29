import * as z from "zod";
import type { LoaderFunctionArgs } from "react-router";
import { PreferenceCookie } from "~/kit/utils/preference-cookie.utils";

const ThemeSchema = z.enum(["light", "dark", "system"]);
export type Theme = z.infer<typeof ThemeSchema>;

const themeCookie = PreferenceCookie.create({ name: "nullish-theme", schema: ThemeSchema });

const DARK_QUERY = "(prefers-color-scheme: dark)";

export const initTheme = async (args: LoaderFunctionArgs): Promise<Theme> =>
  (await themeCookie.read(args)) ?? "system";

export const applyTheme = ({ theme }: { theme: Theme }) => {
  const dark = theme === "dark" || (theme === "system" && matchMedia(DARK_QUERY).matches);

  document.documentElement.classList.toggle("dark", dark);
  document.documentElement.style.colorScheme = dark ? "dark" : "light";
};

export const saveTheme = async ({ theme }: { theme: Theme }) => {
  await themeCookie.save(theme);
};

export const watchSystemTheme = (): (() => void) => {
  const query = matchMedia(DARK_QUERY);
  const onChange = () => applyTheme({ theme: "system" });

  query.addEventListener("change", onChange);

  return () => query.removeEventListener("change", onChange);
};

// On the first visit, or as long as the user hasn't chosen a theme, the server - which renders the
// theme from a cookie - cannot know whether the system theme is dark or light. Therefore, we apply
// the system theme as soon as possible, before the first paint.
export const SYSTEM_THEME_SCRIPT = `(() => {
  const dark = matchMedia("${DARK_QUERY}").matches;

  document.documentElement.classList.toggle("dark", dark);
  document.documentElement.style.colorScheme = dark ? "dark" : "light";
})();`;
