import { createFileRoute } from "@tanstack/react-router";
import { PrivacyPage } from "./privacy/-components/PrivacyPage";
import { brandName, formatMessage, homeBreadcrumb, pageTitle, publicPageHead } from "@/seo/head";
import { canonicalUrl } from "@/seo/site";

export const Route = createFileRoute("/_public/privacy")({
  head: ({ match }) => {
    const common = match.context.common;
    const page = formatMessage(common, "Privacy Notice");
    return publicPageHead({
      pathname: "/privacy",
      title: pageTitle(page, brandName(common)),
      description: formatMessage(
        common,
        "How Everything CS UGM handles browser storage, cookies, review rate-limit hashing, Turnstile, moderation services, retention, and contact channels.",
      ),
      common,
      breadcrumbs: [homeBreadcrumb(common), { name: page, url: canonicalUrl("/privacy") }],
    });
  },
  component: PrivacyPage,
});
