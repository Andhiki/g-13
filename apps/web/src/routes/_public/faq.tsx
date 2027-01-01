import { loadMessages } from "@g13/i18n/messages";
import { createFileRoute } from "@tanstack/react-router";
import { FaqPage } from "./faq/-components/FaqPage";
import { searchQuery } from "@/search";
import { brandName, formatMessage, homeBreadcrumb, pageTitle, publicPageHead } from "@/seo/head";
import { canonicalUrl } from "@/seo/site";
import { buildFaqPageJsonLd } from "@/seo/structured-data";

export const Route = createFileRoute("/_public/faq")({
  validateSearch: ({ tanya, q }: Record<string, unknown>): { tanya?: string; q?: string } => ({
    ...(typeof tanya === "string" && tanya && { tanya }),
    q: searchQuery(q),
  }),
  beforeLoad: async ({ context }) => ({
    faqMessages: await loadMessages(context.language ?? "id", "faq"),
  }),
  head: async ({ match }) => {
    // Imported on demand, so other pages do not download the questions.
    const { questions } = await import("./faq/-shared/questions");
    const common = match.context.common;
    const language = match.context.language ?? "id";
    const page = formatMessage(common, "Academic FAQ");
    const url = canonicalUrl("/faq");
    const faqItems = questions.map((item) => ({
      question: formatMessage(match.context.faqMessages, item.question),
      answer: formatMessage(match.context.faqMessages, item.answer),
    }));
    return publicPageHead({
      pathname: "/faq",
      title: pageTitle(page, brandName(common)),
      description: formatMessage(
        common,
        "Common questions about studying UGM Computer Science: graduation credits, 2021 and 2026 curricula, specializations, final thesis, and academic rules.",
      ),
      common,
      breadcrumbs: [homeBreadcrumb(common), { name: page, url }],
      jsonLd: [buildFaqPageJsonLd({ url, language, items: faqItems })],
    });
  },
  component: FaqPage,
});
