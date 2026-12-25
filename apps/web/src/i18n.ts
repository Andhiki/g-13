import { createInstance } from "i18next";
import type { i18n } from "i18next";
import { initReactI18next } from "react-i18next";
import { i18nOptions, resources } from "@g13/i18n";
import type { Language } from "@g13/i18n";
import type { MessageNamespace, Messages } from "@g13/i18n/messages";

export function createI18n({
  language,
  namespace,
  messages,
  common,
}: {
  language: Language;
  namespace: MessageNamespace;
  messages: Messages;
  common: Messages;
}): i18n {
  const instance = createInstance();
  instance.use(initReactI18next);
  void instance.init({
    ...i18nOptions,
    resources: { [language]: { ...resources[language], common, [namespace]: messages } },
    lng: language,
    initAsync: false,
  });
  return instance;
}

/**
 * Adds a page's message namespace to an existing instance. Navigation reuses one
 * instance per language: rebuilding it re-rendered every translated component.
 */
export function ensureNamespace(
  instance: i18n,
  language: Language,
  namespace: MessageNamespace,
  messages: Messages,
): void {
  if (!instance.hasResourceBundle(language, namespace)) {
    instance.addResourceBundle(language, namespace, messages);
  }
}

export function messageNamespace(pathname: string): MessageNamespace {
  const path = pathname.replace(/\/+$/, "").toLowerCase();
  if (path === "/lecturers" || path.startsWith("/lecturers/")) return "lecturers";
  if (path === "/dashboard" || path.startsWith("/dashboard/")) return "notifications";
  switch (path) {
    case "/compare":
      return "compare";
    case "/roadmap":
      return "roadmap";
    case "/pra-krs":
      return "praKrs";
    case "/exam":
      return "exam";
    case "/resources":
      return "resources";
    case "/alumni":
      return "alumni";
    case "/alumni/all":
      return "alumni";
    case "/faq":
      return "faq";
    case "/privacy":
      return "privacy";
    default:
      return "common";
  }
}
