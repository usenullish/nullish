import {
  isRouteErrorResponse,
  Link,
  Links,
  type MiddlewareFunction,
  Outlet,
  Scripts,
  ScrollRestoration,
  type ShouldRevalidateFunction,
  useRouteLoaderData,
} from "react-router";
import type { Route } from "./+types/root";
import "./app.css";
import { authCookieMiddleware } from "~/context/middlewares/cookie";
import { OrganizationsContext } from "~/context/contexts/organizations.context";
import { CurrenciesServer } from "~/context/server/currencies.server";
import { CurrenciesContext } from "~/context/contexts/currencies.context";
import { UserReportsServer } from "~/context/server/user+reports.server";
import { UserAssistantServer } from "~/context/server/user+assistant.server";
import { LlmUsageContext } from "~/context/contexts/llm-usage.context";
import { AssistantContext } from "~/context/contexts/assistant.context";
import { SettingsContext } from "~/context/contexts/settings.context";
import { DEFAULT_SETTINGS } from "~/context/constants/settings.constants";
import { SYSTEM_THEME_SCRIPT } from "~/kit/theme/theme.services";
import { ThemeProvider } from "~/kit/theme/theme-provider";
import { DEFAULT_KIT, initKit } from "~/kit/init";
import { I18nProvider } from "~/kit/i18n/i18n-provider";
import { NotificationsProvider } from "~/kit/notifications/notifications-provider";
import { PrivacyProvider } from "~/kit/privacy/privacy-provider";
import { SidebarStateProvider } from "~/kit/sidebar/sidebar-state-provider";
import { ActiveConversationProvider } from "~/kit/chat/active-conversation-provider";
import { EnvironmentContext } from "~/kit/environment/environment.context";
import { LegalContext } from "~/kit/legal/legal.context";
import { useNonce } from "~/kit/csp/nonce.context";
import { nonNullish, notEmptyString } from "@usenullish/nullish-common";
import { CenteredLayout } from "~/components/layout/centered-layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "~/ui/components/card";
import { Button } from "~/ui/components/button";
import {
  organizationsLoaderContext,
  organizationsLoaderMiddleware,
} from "~/context/middlewares/organizations";
import { SettingsCache } from "~/context/caches/settings.cache";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

// Server side middlewares
export const middleware: MiddlewareFunction[] = [
  authCookieMiddleware,
  organizationsLoaderMiddleware,
];

const FALLBACK_DATA: Awaited<ReturnType<typeof loader>> = [
  undefined,
  undefined,
  DEFAULT_KIT,
  undefined,
  undefined,
  DEFAULT_SETTINGS,
];

export function Layout({ children }: { children: React.ReactNode }) {
  const [_, __, kit] = useRouteLoaderData<typeof loader>("root") ?? FALLBACK_DATA;
  const {
    theme,
    i18n,
    metadata: { title, description, image: socialImage },
  } = kit;
  const nonce = useNonce();

  return (
    <html
      lang={i18n.lang}
      className={theme === "dark" ? "dark" : undefined}
      suppressHydrationWarning={theme === "system"}
    >
      <head>
        <title>{title}</title>

        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />

        <meta name="robots" content="noindex" />

        <meta name="description" content={description} />

        <meta property="og:title" content={title} />
        <meta property="og:description" content={description} />
        {nonNullish(socialImage) && <meta property="og:image" content={socialImage} />}
        <meta property="og:type" content="website" />

        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={title} />
        <meta name="twitter:description" content={description} />
        {nonNullish(socialImage) && <meta name="twitter:image" content={socialImage} />}

        {theme === "system" && (
          <script
            nonce={nonce}
            suppressHydrationWarning
            dangerouslySetInnerHTML={{ __html: SYSTEM_THEME_SCRIPT }}
          />
        )}

        <Links />

        <link rel="icon" href="/favicon.ico" sizes="32x32" />
        <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
      </head>
      <body>
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

export const loader = async (args: Route.LoaderArgs) => {
  const organizationsLoader = args.context.get(organizationsLoaderContext);

  return await Promise.all([
    organizationsLoader.listAll(),
    CurrenciesServer.create().listAll(args),
    initKit(args),
    UserReportsServer.create().getLlmUsage(args),
    UserAssistantServer.create().getAssistant(args),
    SettingsCache.getInstance().get(),
  ]);
};

export const shouldRevalidate: ShouldRevalidateFunction = ({ currentUrl, nextUrl }) =>
  currentUrl.href === nextUrl.href;

export default function App({ loaderData }: Route.ComponentProps) {
  const [
    organizationsResult,
    currenciesResult,
    kit,
    llmUsageResult,
    assistantResult,
    settingsResult,
  ] = loaderData ?? [
    { organizations: undefined },
    { currencies: undefined },
    DEFAULT_KIT,
    undefined,
    undefined,
    DEFAULT_SETTINGS,
  ];

  const { theme, i18n, privacy, sidebarState, environment, legal } = kit;

  return (
    <ThemeProvider initialTheme={theme}>
      <NotificationsProvider>
        <I18nProvider initialI18n={i18n}>
          <PrivacyProvider initialPrivacy={privacy}>
            <SidebarStateProvider initialSidebarState={sidebarState}>
              <EnvironmentContext.Provider value={environment}>
                <LegalContext.Provider value={legal}>
                  <SettingsContext.Provider value={settingsResult?.settings}>
                    <ActiveConversationProvider>
                      <OrganizationsContext.Provider value={organizationsResult?.data}>
                        <CurrenciesContext.Provider value={currenciesResult?.data}>
                          <LlmUsageContext.Provider value={llmUsageResult?.llmUsage}>
                            <AssistantContext.Provider value={assistantResult?.assistant}>
                              <Outlet />
                            </AssistantContext.Provider>
                          </LlmUsageContext.Provider>
                        </CurrenciesContext.Provider>
                      </OrganizationsContext.Provider>
                    </ActiveConversationProvider>
                  </SettingsContext.Provider>
                </LegalContext.Provider>
              </EnvironmentContext.Provider>
            </SidebarStateProvider>
          </PrivacyProvider>
        </I18nProvider>
      </NotificationsProvider>
    </ThemeProvider>
  );
}

// https://reactrouter.com/how-to/error-boundary
export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  const [, , { i18n }] = useRouteLoaderData<typeof loader>("root") ?? FALLBACK_DATA;

  let title = i18n.errors.label.shoot;
  let details = i18n.errors.text.unexpected;
  let stack: string | undefined;

  if (isRouteErrorResponse(error)) {
    title = error.status === 404 ? i18n.errors.label.oops : title;
    details =
      error.status === 404
        ? i18n.errors.text.not_found
        : typeof error.data === "string" && notEmptyString(error.data)
          ? error.data
          : error.statusText || details;
  } else if (import.meta.env.DEV && error && error instanceof Error) {
    details = error.message;
    stack = error.stack;
  }

  return (
    <CenteredLayout>
      <Card className="w-full max-w-sm" {...testId(testIds.errors.page)}>
        <CardHeader>
          <CardTitle className="text-lg">{title}</CardTitle>
          <CardDescription>{details}</CardDescription>
        </CardHeader>

        {stack && (
          <CardContent>
            <pre className="max-h-64 overflow-auto text-[10px]">
              <code>{stack}</code>
            </pre>
          </CardContent>
        )}

        <CardContent>
          <Button className="w-full" nativeButton={false} render={<Link to="/" replace />}>
            {i18n.errors.action.back_home}
          </Button>
        </CardContent>
      </Card>
    </CenteredLayout>
  );
}
