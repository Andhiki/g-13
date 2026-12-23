import { useRef, useState } from "react";
import { webMcpFormProps } from "@/agents/webmcp-attrs";
import { useLocale } from "@/useLocale";
import { Accordion } from "@/ui/accordion";
import { useKeyboardShortcuts, useShortcutHint } from "@/ui/shortcuts";
import { LinkButton } from "@/ui/link-button";
import { EmptyState } from "@/ui/empty-state";
import { SearchField } from "@/ui/search-field";
import { Typography } from "@/ui/typography";

import { questions, sections } from "../-shared/questions";
import type { SectionId } from "../-shared/questions";

function FaqSectionGroup({
  title,
  items,
}: {
  title: string;
  items: { question: string; answer: string }[];
}) {
  const { text } = useLocale("faq");
  return (
    <section aria-label={text(title)} className="border-t border-stroke-soft-200 pt-5">
      <Typography as="h2" variant="subtitle1" color="strong" className="m-0">
        {text(title)}
      </Typography>
      <Accordion.Root type="single" collapsible className="mt-2 divide-y divide-stroke-soft-200">
        {items.map((item) => (
          <Accordion.Item key={item.question} value={item.question}>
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
  );
}

function FaqFilterBar({
  matchingGroups,
  selectedSection,
  searchResultCount,
  onSelectSection,
}: {
  matchingGroups: { id: SectionId; title: string; items: { question: string; answer: string }[] }[];
  selectedSection: SectionId | "all";
  searchResultCount: number;
  onSelectSection: (section: SectionId | "all") => void;
}) {
  const { text } = useLocale("faq");
  return (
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
          onClick={() => onSelectSection("all")}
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
            onClick={() => onSelectSection(section.id)}
          >
            {text(section.title)} ({section.items.length})
          </LinkButton.Root>
        ))}
      </div>
    </div>
  );
}

function FaqResults({
  groups,
}: {
  groups: { id: SectionId; title: string; items: { question: string; answer: string }[] }[];
}) {
  const { text } = useLocale("faq");
  if (!groups.length) {
    return (
      <EmptyState.Root align="center" className="mt-7">
        <EmptyState.Title>{text("No matching questions")}</EmptyState.Title>
        <EmptyState.Description>
          {text("Try a different word or clear your search.")}
        </EmptyState.Description>
      </EmptyState.Root>
    );
  }
  return (
    <div className="mt-7 space-y-9">
      {groups.map((section) => (
        <FaqSectionGroup key={section.id} title={section.title} items={section.items} />
      ))}
    </div>
  );
}

function FaqSearchInput({
  searchInput,
  query,
  hintText,
  onQueryChange,
}: {
  searchInput: React.RefObject<HTMLInputElement | null>;
  query: string;
  hintText: string;
  onQueryChange: (value: string) => void;
}) {
  const { text } = useLocale("faq");
  return (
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
        hint={hintText}
        value={query}
        onValueChange={onQueryChange}
      />
    </form>
  );
}

export function FaqPage() {
  const { text, language } = useLocale("faq");
  const [query, setQuery] = useState("");
  const [selectedSection, setSelectedSection] = useState<SectionId | "all">("all");
  const searchInput = useRef<HTMLInputElement>(null);
  const locale = language === "id" ? "id-ID" : "en";
  const normalizedQuery = query.trim().toLocaleLowerCase(locale);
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
    question: text(item.question),
    answer: text(item.answer),
  }));
  const matchingGroups = sections.map((section) => ({
    ...section,
    items: localizedQuestions.filter(
      (item) =>
        item.section === section.id &&
        `${item.question} ${item.answer}`.toLocaleLowerCase(locale).includes(normalizedQuery),
    ),
  }));
  const groups = matchingGroups.filter(
    (section) =>
      section.items.length > 0 && (selectedSection === "all" || section.id === selectedSection),
  );
  const searchResultCount = matchingGroups.reduce(
    (count, section) => count + section.items.length,
    0,
  );
  return (
    <main className="min-h-[calc(100dvh-var(--app-header-height))] bg-bg-white-0 px-5 py-10 text-text-strong-950 sm:px-8 sm:py-16 lg:px-12 lg:py-20">
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-10 lg:grid-cols-[minmax(250px,0.85fr)_minmax(0,1.15fr)] lg:gap-16 xl:gap-24">
        <header className="lg:sticky lg:top-28 lg:self-start">
          <Typography as="h1" variant="pageTitle" className="m-0">
            {text("FAQ")}
          </Typography>
        </header>

        <section aria-label={text("FAQ")} className="grid grid-cols-1 content-start">
          <FaqSearchInput
            searchInput={searchInput}
            query={query}
            hintText={searchHint.text}
            onQueryChange={setQuery}
          />
          <FaqFilterBar
            matchingGroups={matchingGroups}
            selectedSection={selectedSection}
            searchResultCount={searchResultCount}
            onSelectSection={setSelectedSection}
          />
          <FaqResults groups={groups} />
        </section>
      </div>
    </main>
  );
}
