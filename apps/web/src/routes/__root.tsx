import { RouteErrorPage, StatusPage } from "./-StatusPage";
import { Toaster } from "../ui/toast";
import { PublicFrame } from "./_public/-PublicFrame";
import { createRootRouteWithContext, HeadContent, Outlet, Scripts } from "@tanstack/react-router";
import { useState } from "react";
import type { ReactNode } from "react";
import { AppPreferences } from "../ui/theme-preference";
import { earlyClickScript } from "../ui/early-click";
import { darkModeScript } from "../ui/theme-preferences";
import { I18nextProvider } from "react-i18next";
import interFont from "../fonts/inter-subset.woff2?url";
import geistFont from "../fonts/geist-subset.woff2?url";
import appStyles from "../styles.css?url";
import { createI18n, ensureNamespace, messageNamespace } from "../i18n";
import { readLanguage } from "../language";
import { loadMessages } from "@g13/i18n/messages";
import type { Language } from "@g13/i18n";
import type { QueryClient } from "@tanstack/react-query";
import { rootSeoHead } from "../seo/head";

export const Route = createRootRouteWithContext<{
  language?: Language;
  queryClient: QueryClient;
}>()({
  beforeLoad: async ({ context }) => {
    const language = context.language ?? readLanguage();
    return { language, common: await loadMessages(language, "common") };
  },
  loader: async ({ context, location }) => {
    const namespace = messageNamespace(location.pathname);
    return {
      language: context.language,
      pathname: location.pathname,
      namespace,
      common: context.common,
      messages: await loadMessages(context.language, namespace),
    };
  },
  shouldReload: true,
  head: ({ loaderData }) => {
    const seo = rootSeoHead({
      language: loaderData?.language ?? "id",
      common: loaderData?.common,
    });
    return {
      meta: seo.meta,
      links: [
        {
          rel: "preload",
          as: "font",
          type: "font/woff2",
          crossOrigin: "anonymous",
          href: interFont,
        },
        {
          rel: "preload",
          as: "font",
          type: "font/woff2",
          crossOrigin: "anonymous",
          href: geistFont,
        },
        ...seo.links,
        { rel: "stylesheet", href: appStyles },
      ],
      scripts: seo.scripts,
    };
  },
  shellComponent: RootDocument,
  component: Outlet,
  notFoundComponent: NotFound,
  errorComponent: RouteErrorPage,
});

function NotFound() {
  return (
    <PublicFrame>
      <StatusPage kind="notFound" />
    </PublicFrame>
  );
}

const fallbackLocale = {
  language: "id" as const,
  namespace: "common" as const,
  messages: {},
  common: {},
};

/**
 * The analytics beacon belongs to the deployed edge. Skip loopback hosts (local preview / E2E
 * run a production build, where cloudflareinsights.com fails CORS from 127.0.0.1) and defer
 * loading until idle so it never blocks first paint or hydration.
 */
const loadAnalyticsBeacon = import.meta.env.PROD && import.meta.env.MODE !== "local-e2e";
const analyticsBeaconScript = `(function(){var h=location.hostname;if(h==="localhost"||h==="127.0.0.1"||h==="[::1]")return;function load(){var s=document.createElement("script");s.type="module";s.src="https://static.cloudflareinsights.com/beacon.min.js";s.setAttribute("data-cf-beacon",'{"token": "38f322cab5754b91a26627775d91250a"}');document.head.appendChild(s)}if("requestIdleCallback" in window){requestIdleCallback(load,{timeout:4000})}else{window.addEventListener("load",load,{once:true})}})();`;

/**
 * The document shell. It reads only the language from the root loader data; the rest is read
 * by `AppI18n`, so a navigation re-renders as little as possible here.
 *
 * Motion components are `motion.*` (imported as `m`) with no `LazyMotion` provider:
 * `LazyMotion` hands out a new context value whenever it re-renders, and this shell
 * re-renders on every router commit, which re-rendered every animated component each time.
 */
function RootDocument({ children }: { children: ReactNode }) {
  const language = Route.useLoaderData({ select: (data) => data?.language ?? "id" });
  return (
    <html
      lang={language}
      suppressHydrationWarning
      className="m-0 h-full w-full min-w-80 bg-bg-white-0 font-sans text-text-strong-950 [&_.remixicon_path]:origin-center [&_.remixicon_path]:scale-[0.8996] [font-synthesis:none] [text-rendering:optimizeLegibility] [&_a:focus-visible]:outline-2 [&_a:focus-visible]:outline-offset-1 [&_a:focus-visible]:outline-primary-base"
    >
      <head>
        <meta name="theme-color" media="(prefers-color-scheme: light)" content="#ffffff" />
        <meta name="theme-color" media="(prefers-color-scheme: dark)" content="#171717" />
        <HeadContent />
        {loadAnalyticsBeacon && (
          <script
            // A constant script, not user input.
            // react-doctor-disable-next-line react-doctor/dangerous-html-sink
            dangerouslySetInnerHTML={{ __html: analyticsBeaconScript }}
          />
        )}
        <script dangerouslySetInnerHTML={{ __html: darkModeScript }} />
        <script
          // A constant script, not user input.
          // react-doctor-disable-next-line react-doctor/dangerous-html-sink
          dangerouslySetInnerHTML={{ __html: earlyClickScript }}
        />
        <script
          // A constant script, not user input.
          // react-doctor-disable-next-line react-doctor/dangerous-html-sink
          dangerouslySetInnerHTML={{
            __html:
              'try{if(localStorage.getItem("g13-blur")==="off")document.documentElement.setAttribute("data-no-blur","")}catch{}',
          }}
        />
      </head>
      <body className="m-0 h-full w-full min-w-80 bg-bg-white-0">
        <AppI18n>
          <AppPreferences>
            <div id="root" className="m-0 h-full w-full min-w-80">
              {children}
              <Toaster />
            </div>
          </AppPreferences>
        </AppI18n>
        <Scripts />
      </body>
    </html>
  );
}

/**
 * One i18n instance per language; each page's message namespace is added to it. Reads the
 * whole root loader data, so it re-renders on navigation, but its children come from the
 * shell unchanged and are skipped.
 */
function AppI18n({ children }: { children: ReactNode }) {
  const { language, namespace, messages, common } = Route.useLoaderData() ?? fallbackLocale;
  // Only a language change needs a new instance; namespaces are added below.
  const [instance, setInstance] = useState(() => ({
    language,
    i18n: createI18n({ language, namespace, messages, common }),
  }));
  let { i18n } = instance;
  if (instance.language !== language) {
    i18n = createI18n({ language, namespace, messages, common });
    setInstance({ language, i18n });
  }
  ensureNamespace(i18n, language, namespace, messages);
  return <I18nextProvider i18n={i18n}>{children}</I18nextProvider>;
}
