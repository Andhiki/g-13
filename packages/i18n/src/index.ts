import type { Resource } from "i18next";

export const defaultLanguage = "id";
export const supportedLanguages = ["id", "en"] as const;
export type Language = (typeof supportedLanguages)[number];

const resourcesData = {
  id: {
    translation: {
      navigation: {
        label: "Navigasi aplikasi",
        skip: "Langsung ke konten",
        mobileLabel: "Navigasi seluler",
        curriculum: "Kurikulum",
        examArchive: "Arsip Ujian",
        alumni: "Alumni",
        lecturers: "Dosen",
        resources: "Sumber Belajar",
        roadmap: "Roadmap",
        faq: "FAQ",
        open: "Buka navigasi",
        close: "Tutup navigasi",
        home: "OmahTI dan HIMAKOM UGM — beranda",
        github: "Buka repositori GitHub (tab baru)",
      },
      settings: {
        title: "Pengaturan",
        appearance: "Tampilan",
        blur: "Efek blur latar belakang",
        behaviour: "Interaksi",
        language: "Bahasa",
        theme: "Tema",
        colorScheme: "Skema warna",
        system: "Sistem",
        dark: "Gelap",
        light: "Terang",
        pointerCursor: "Gunakan kursor penunjuk",
        contributeLink: "Bantu perbaiki bug dan data usang di GitHub 🍵",
        privacyLink: "Privasi",
      },
      notFound: {
        title: "Halaman tidak ditemukan",
        description:
          "Belok kiri, belok kanan… sepertinya kita tersesat. Yuk, kembali ke peta kurikulum.",
        home: "Kembali",
      },
      error: {
        title: "Ada yang tidak beres",
        description: "Ada sambungan yang putus. Kita coba hubungkan lagi, yuk.",
        retry: "Coba lagi",
      },
      language: {
        switchTo: "Beralih ke bahasa Inggris",
        loadFailed: "Bahasa gagal dimuat. Periksa koneksi dan muat ulang untuk mencoba lagi.",
        reload: "Muat ulang",
      },
    },
  },
  en: {
    translation: {
      navigation: {
        label: "App navigation",
        skip: "Skip to content",
        mobileLabel: "Mobile navigation",
        curriculum: "Curriculum",
        examArchive: "Exam archive",
        alumni: "Alumni",
        lecturers: "Lecturers",
        resources: "Learning resources",
        roadmap: "Roadmap",
        faq: "FAQ",
        open: "Open navigation",
        close: "Close navigation",
        home: "OmahTI and HIMAKOM UGM — home",
        github: "Open GitHub repository (new tab)",
      },
      settings: {
        title: "Settings",
        appearance: "Appearance",
        blur: "Background blur",
        behaviour: "Interaction",
        language: "Language",
        theme: "Theme",
        colorScheme: "Color scheme",
        system: "System",
        dark: "Dark",
        light: "Light",
        pointerCursor: "Use pointer cursor",
        contributeLink: "Help fix bugs and outdated data on GitHub 🍵",
        privacyLink: "Privacy",
      },
      notFound: {
        title: "Page not found",
        description:
          "Left turn, right turn… looks like we’re lost. Let’s head back to the curriculum map.",
        home: "Back",
      },
      error: {
        title: "Something went wrong",
        description: "A connection came loose. Let’s try putting it back together.",
        retry: "Try again",
      },
      language: {
        switchTo: "Switch to Indonesian",
        loadFailed:
          "The language could not be loaded. Check your connection and reload to try again.",
        reload: "Reload",
      },
    },
  },
} as const;

export const resources: Resource = resourcesData;

/** The missing page's title, for the server's `<head>`, which has no i18n instance. */
export function notFoundTitle(language: Language): string {
  return resourcesData[language].translation.notFound.title;
}

export const i18nOptions: {
  resources: Resource;
  fallbackLng: typeof defaultLanguage;
  supportedLngs: Language[];
  defaultNS: "translation";
  interpolation: { escapeValue: false };
  fallbackNS: string;
  nsSeparator: false;
} = {
  resources,
  fallbackLng: defaultLanguage,
  supportedLngs: [...supportedLanguages],
  defaultNS: "translation",
  interpolation: { escapeValue: false },
  fallbackNS: "common",
  nsSeparator: false,
};

declare module "i18next" {
  interface CustomTypeOptions {
    defaultNS: "translation";
    resources: {
      translation: (typeof resourcesData)["id"]["translation"];
      common: Record<string, string>;
      roadmap: Record<string, string>;
      exam: Record<string, string>;
      resources: Record<string, string>;
      alumni: Record<string, string>;
      lecturers: Record<string, string>;
      notifications: Record<string, string>;
      faq: Record<string, string>;
      privacy: Record<string, string>;
      tebak: Record<string, string>;
    };
  }
}

function isLanguage(value: string | undefined): value is Language {
  return value === "id" || value === "en";
}

export function resolveLanguage(cookie?: string, acceptLanguage = ""): Language {
  if (isLanguage(cookie)) return cookie;
  const preferences = acceptLanguage
    .split(",")
    .map((entry) => {
      const [code, ...parameters] = entry.trim().toLowerCase().split(";");
      const quality = parameters.find((parameter) => parameter.trim().startsWith("q="));
      return { code: code.split("-")[0], quality: quality ? Number(quality.trim().slice(2)) : 1 };
    })
    .filter((entry) => Number.isFinite(entry.quality) && entry.quality > 0)
    .sort((left, right) => right.quality - left.quality);
  return (
    preferences.find((entry): entry is { code: Language; quality: number } =>
      isLanguage(entry.code),
    )?.code ?? defaultLanguage
  );
}

export function courseTitle(
  course: { title: string; englishTitle: string },
  language: Language,
): string {
  return language === "en" && course.englishTitle.trim() ? course.englishTitle : course.title;
}
