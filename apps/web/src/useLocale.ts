import type { CurriculumCourse } from "@g13/domain/curricula";
import { useContext } from "react";
import { I18nContext } from "react-i18next";
import type { i18n } from "i18next";
import { courseTitle } from "@g13/i18n";
import type { Language } from "@g13/i18n";
import type { MessageNamespace } from "@g13/i18n/messages";

type Text = (key: string, values?: Record<string, unknown>) => string;

// One `text` function per i18n instance and namespace. The root keeps one instance per
// language and replaces it when the language changes, which re-renders every reader of the
// context, so this needs none of `useTranslation`'s per-component subscriptions and state.
const texts = new WeakMap<i18n, Map<MessageNamespace, Text>>();

// Results of calls without values, per instance. Lists translate the same labels for
// every row; a lookup through i18next each time adds up. Cleared when a bundle is added.
const results = new WeakMap<i18n, Map<string, string>>();

function textFor(instance: i18n, namespace: MessageNamespace): Text {
  let byNamespace = texts.get(instance);
  let cache = results.get(instance);
  if (!byNamespace || !cache) {
    texts.set(instance, (byNamespace = new Map<MessageNamespace, Text>()));
    results.set(instance, (cache = new Map<string, string>()));
    const clear = cache;
    instance.store.on("added", () => clear.clear());
  }
  let text = byNamespace.get(namespace);
  if (!text) {
    const t = instance.getFixedT(null, namespace);
    const known = cache;
    text = (key, values) => {
      if (values) return t(key, { ...values, keySeparator: false, defaultValue: key });
      const cacheKey = `${namespace}\u0000${key}`;
      let result = known.get(cacheKey);
      if (result === undefined) {
        result = t(key, { keySeparator: false, defaultValue: key });
        known.set(cacheKey, result);
      }
      return result;
    };
    byNamespace.set(namespace, text);
  }
  return text;
}

const courseNames: Record<Language, (course: CurriculumCourse) => string> = {
  id: (course) => courseTitle(course, "id"),
  en: (course) => courseTitle(course, "en"),
};

/** Translated UI text for a namespace. Returned functions are stable while the language is. */
export function useLocale(namespace: MessageNamespace = "common") {
  const { i18n } = useContext(I18nContext);
  const language: Language = i18n.resolvedLanguage === "en" ? "en" : "id";
  return { text: textFor(i18n, namespace), language, courseName: courseNames[language] };
}
