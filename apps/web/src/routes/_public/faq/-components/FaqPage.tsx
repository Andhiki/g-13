import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { webMcpFormProps } from "@/agents/webmcp-attrs";
import { includesEveryWord } from "@/text-match";
import { useLocale } from "@/useLocale";
import { Accordion } from "@/ui/accordion";
import { useKeyboardShortcuts, useShortcutHint } from "@/ui/shortcuts";
import { LinkButton } from "@/ui/link-button";
import { EmptyState } from "@/ui/empty-state";
import { SearchField } from "@/ui/search-field";
import { useUrlQuery } from "@/ui/use-url-query";
import { Typography } from "@/ui/typography";
import { PublicSplitPage } from "../../-PublicFrame";
import { Route } from "../../faq";
import { questions, questionSlug, sections } from "../-shared/questions";
import type { SectionId } from "../-shared/questions";

export function FaqPage() {
  const { text, language } = useLocale("faq");
  const [selectedSection, setSelectedSection] = useState<SectionId | "all">("all");
  const { tanya, q: urlQuery } = Route.useSearch();
  const navigate = Route.useNavigate();
  const [query, setQuery] = useUrlQuery("/faq", urlQuery ?? "", (q) => {
    void navigate({
      search: (previous) => ({ ...previous, q }),
      replace: true,
      resetScroll: false,
    });
  });
  const linked = questions.find((item) => questionSlug(item.question) === tanya);
  const linkedSlug = linked && questionSlug(linked.question);
  const [open, setOpen] = useState<Partial<Record<SectionId, string>>>(
    linked ? { [linked.section]: linkedSlug } : {},
  );
  // The question last opened by a click here, which is already on screen.
  const [clicked, setClicked] = useState<string | null>(null);
  const [shownLink, setShownLink] = useState(linkedSlug);
  if (shownLink !== linkedSlug) {
    setShownLink(linkedSlug);
    // A link followed while this page is open, such as from the global search.
    if (linked && linkedSlug !== clicked) {
      setOpen({ ...open, [linked.section]: linkedSlug });
      setSelectedSection("all");
    }
  }
  useEffect(() => {
    if (!linkedSlug || linkedSlug === clicked) return;
    // After the router has put the new page at its top.
    const frame = requestAnimationFrame(() =>
      document.getElementById(linkedSlug)?.scrollIntoView({ block: "center" }),
    );
    return () => cancelAnimationFrame(frame);
  }, [linkedSlug, clicked]);
  const toggleQuestion = (section: SectionId, slug: string | undefined) => {
    setOpen({ ...open, [section]: slug });
    setClicked(slug ?? null);
    // The address bar always links to the answer being read.
    void navigate({
      search: (previous) => ({ ...previous, tanya: slug }),
      replace: true,
      resetScroll: false,
    });
  };
  const searchInput = useRef<HTMLInputElement>(null);
  const locale = language === "id" ? "id-ID" : "en";
  // On mobile the search field is always on screen, so the shortcut only applies on desktop.
  useKeyboardShortcuts({
    "/": {
      run: () => searchInput.current?.focus(),
      description: "Search questions and answers",
      when: () => window.matchMedia("(min-width: 640px)").matches,
    },
  });
  const searchHint = useShortcutHint("/");
  const localizedQuestions = questions.map((item) => ({
    ...item,
    slug: questionSlug(item.question),
    question: text(item.question),
    answer: text(item.answer),
  }));
  const matchingGroups = sections.map((section) => ({
    ...section,
    items: localizedQuestions.filter(
      (item) =>
        item.section === section.id &&
        includesEveryWord(`${item.question} ${item.answer}`, query, locale),
    ),
  }));
  const groups = matchingGroups.filter(
    (section) =>
      section.items.length > 0 && (selectedSection === "all" || section.id === selectedSection),
  );
  const shownCount = groups.reduce((count, section) => count + section.items.length, 0);
  const searchResultCount = matchingGroups.reduce(
    (count, section) => count + section.items.length,
    0,
  );

  return (
    <PublicSplitPage title={text("FAQ")}>
      <section aria-label={text("FAQ")} className="grid grid-cols-1 content-start">
        <form
          role="search"
          {...webMcpFormProps(
            "search_faq",
            "Search CS UGM frequently asked questions about graduation credits, specializations, thesis stages, and curriculum transition rules.",
          )}
          action={() => {}}
        >
          <SearchField
            inputRef={searchInput}
            name="query"
            toolParamDescription="Keywords to match in FAQ questions and answers."
            label={text("Search questions and answers")}
            placeholder={text("Search questions and answers")}
            clearLabel={text("Clear search")}
            hint={searchHint.text}
            value={query}
            onValueChange={setQuery}
          />
        </form>
        <Typography role="status" className="sr-only">
          {query.trim() && shownCount > 0
            ? text("Matching questions: {{count}}", { count: shownCount })
            : null}
        </Typography>
        <div className="mt-6">
          <div
            role="group"
            aria-label={text("FAQ topic filters")}
            className="flex flex-wrap gap-2 pointer-coarse:gap-x-4 pointer-coarse:gap-y-0"
          >
            <LinkButton.Root
              type="button"
              className="pointer-coarse:min-h-11"
              variant={selectedSection === "all" ? "primary" : "gray"}
              underline={selectedSection === "all"}
              aria-pressed={selectedSection === "all"}
              onClick={() => setSelectedSection("all")}
            >
              {text("All topics")} ({searchResultCount})
            </LinkButton.Root>
            {matchingGroups.map((section) => (
              <LinkButton.Root
                key={section.id}
                type="button"
                className="h-auto max-w-full text-left whitespace-normal pointer-coarse:min-h-11"
                variant={selectedSection === section.id ? "primary" : "gray"}
                underline={selectedSection === section.id}
                aria-pressed={selectedSection === section.id}
                onClick={() => setSelectedSection(section.id)}
              >
                {text(section.title)} ({section.items.length})
              </LinkButton.Root>
            ))}
          </div>
        </div>
        {groups.length ? (
          <div className="mt-7 space-y-9">
            {groups.map((section) => (
              <section
                key={section.id}
                aria-label={text(section.title)}
                className="border-t border-stroke-soft-200 pt-5"
              >
                <Typography as="h2" variant="subtitle1" color="strong" className="m-0">
                  {text(section.title)}
                </Typography>
                <Accordion.Root
                  collapsible
                  className="mt-2 divide-y divide-stroke-soft-200"
                  value={[open[section.id] ?? []].flat()}
                  onValueChange={([slug]) => toggleQuestion(section.id, slug)}
                >
                  {section.items.map((item) => (
                    <Accordion.Item key={item.slug} id={item.slug} value={item.slug}>
                      <Accordion.Header>
                        <Accordion.Trigger>
                          {item.question}
                          <Accordion.Arrow aria-hidden="true" className="shrink-0" />
                        </Accordion.Trigger>
                      </Accordion.Header>
                      <Accordion.Content className="max-w-3xl pb-4 leading-relaxed">
                        {item.answer}
                      </Accordion.Content>
                    </Accordion.Item>
                  ))}
                </Accordion.Root>
              </section>
            ))}
          </div>
        ) : (
          <EmptyState.Root align="center" role="status" className="mt-7">
            <EmptyState.Title>{text("No matching questions")}</EmptyState.Title>
            <EmptyState.Description>
              {text("Try a different word or clear your search.")}
            </EmptyState.Description>
          </EmptyState.Root>
        )}
        <div className="mt-9 border-t border-stroke-soft-200 pt-5">
          <LinkButton.Root asChild variant="gray" size="small" underline>
            <Link to="/privacy">{text("Privacy Notice")}</Link>
          </LinkButton.Root>
        </div>
      </section>
    </PublicSplitPage>
  );
}
