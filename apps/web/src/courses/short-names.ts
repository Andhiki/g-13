type ShortNameRow = {
  /** Curriculum titles of one course, or an exam archive folder that no course has. */
  titles: readonly string[];
  /** Read from the paper file names in the exam archive, such as `UAS jarkom.pdf`. */
  archive?: readonly string[];
  /** Names the curriculum documents in `docs/curriculum` use for the same course. */
  book?: readonly string[];
  /** In common use among Indonesian computing students, but not found in a UGM source. */
  common?: readonly string[];
};

/**
 * The names students type for a course, shared by every course and exam search. Add one here,
 * under the field that says where it comes from, and all of them find it.
 */
export const shortNameRows: readonly ShortNameRow[] = [
  { titles: ["Algoritma dan Struktur Data"], archive: ["asd"], common: ["strukdat"] },
  {
    titles: ["Aljabar Vektor dan Matriks", "Aljabar Linier Fundamental"],
    archive: ["alf", "avm"],
    book: ["aljabar linear fundamental"],
    common: ["alin"],
  },
  {
    titles: ["Desain dan Analisis Algoritma", "Analisis Algoritma dan Kompleksitas"],
    archive: ["aak"],
    common: ["daa"],
  },
  { titles: ["Audit Teknologi Informasi"], archive: ["audit dan kontrol it"] },
  { titles: ["Basis Data"], archive: ["basdat"] },
  { titles: ["Grafika Komputer"], archive: ["grafkom"] },
  { titles: ["Informatika Sosial"], archive: ["insos"] },
  { titles: ["Interaksi Manusia Komputer"], archive: ["imk"] },
  { titles: ["Pengantar Sistem Siber-Fisik", "Internet of Things dan Aplikasinya"], book: ["iot"] },
  { titles: ["Jaringan Komputer"], archive: ["jarkom"] },
  { titles: ["Jaringan Syaraf Tiruan"], archive: ["jst"] },
  {
    titles: ["Kalkulus Vektor dan Integral", "Integral dan Persamaan Diferensial"],
    archive: ["ipd"],
  },
  {
    titles: ["Kecerdasan Artifisial"],
    archive: ["ai", "intelegensia buatan", "inteligensia buatan"],
    common: ["kecerdasan buatan"],
  },
  { titles: ["Kerja Praktik"], book: ["magang"], common: ["kp"] },
  { titles: ["Kewarganegaraan"], archive: ["kwn"] },
  { titles: ["Kimia Dasar", "Kimia Dasar 1"], archive: ["kimdas"] },
  { titles: ["Konsep Bahasa Pemrograman"], archive: ["kbp"] },
  { titles: ["Konsep Fisika"], archive: ["konfis"] },
  {
    titles: ["Kriptografi dan Keamanan Informasi", "Kriptografi dan Keamanan Jaringan"],
    archive: ["kripto"],
  },
  { titles: ["Lingkungan Cerdas dan Intelijen"], archive: ["lci"] },
  { titles: ["Logika Informatika"], archive: ["logif"] },
  {
    titles: ["Manajemen Proyek", "Manajemen Proyek Teknologi Informasi"],
    common: ["mpti", "manpro"],
  },
  { titles: ["Matematika Diskrit"], archive: ["matdis"] },
  { titles: ["Matematika Kontekstual"], archive: ["matkon"] },
  { titles: ["Metode Numerik"], common: ["metnum"] },
  { titles: ["Metode Rekayasa Perangkat Lunak"], archive: ["rpl", "mrpl"] },
  { titles: ["Metode Statistika"], archive: ["metstat"] },
  { titles: ["Metodologi Penelitian Ilmu Komputer"], archive: ["metopen", "mpik"] },
  { titles: ["Organisasi dan Arsitektur Komputer"], archive: ["orkom"] },
  { titles: ["Pembelajaran Mesin"], archive: ["ml"] },
  { titles: ["Pembelajaran Mesin Mendalam"], book: ["dl"] },
  { titles: ["Pemrograman", "Pemrograman 1"], common: ["alpro"] },
  { titles: ["Pemrograman Web"], archive: ["progweb"], common: ["pemweb"] },
  { titles: ["Pemrosesan Bahasa Alami"], book: ["nlp"] },
  { titles: ["Pengantar Ilmu Komputer"], archive: ["pik"] },
  { titles: ["Pengantar Statistika"], archive: ["pengstat"] },
  { titles: ["Pengembangan Perangkat Lunak"], archive: ["ppl"] },
  { titles: ["Pengembangan Perangkat Lunak Berorientasi Obyek"], archive: ["pplbo"] },
  { titles: ["Pengembangan Pusat Komputasi Data"], archive: ["ppkd"] },
  { titles: ["Pengenalan Pola"], archive: ["pp"] },
  {
    titles: ["Penglihatan Komputer dan Analisis Visual", "Penglihatan Komputer dan Analisis Citra"],
    archive: ["cv", "comvis"],
  },
  { titles: ["Pengolahan Citra Digital"], archive: ["pcd"] },
  {
    titles: ["Penulisan dan Integritas Akademik", "Penulisan Akademik dan Etika"],
    archive: ["pae"],
  },
  { titles: ["Penulisan Karya Ilmiah"], archive: ["pki"] },
  { titles: ["Persamaan Diferensial Elementer"], archive: ["pde"] },
  {
    titles: ["Praktikum Algoritma dan Struktur Data"],
    archive: ["pasd"],
    book: ["praktikum pemrograman 2"],
  },
  { titles: ["Praktikum Basis Data"], archive: ["pbasdat"] },
  { titles: ["Praktikum Pemrograman"], archive: ["ppemrog"], book: ["praktikum pemrograman 1"] },
  {
    titles: ["Praktikum Sistem Operasi dan Jaringan", "Praktikum Sistem Komputer dan Jaringan"],
    archive: ["pjarkom", "pso"],
    book: ["praktikum jaringan komputer", "praktikum sistem operasi"],
  },
  {
    titles: ["Probabilitas dan Statistika", "Probabilitas dan Proses Stokastika"],
    archive: ["pps", "probstok"],
    common: ["probstat"],
  },
  { titles: ["Proyek Capstone", "Proyek Rekayasa Perangkat Lunak"], archive: ["prpl"] },
  // Any title that names the field, such as "Workshop Rekayasa Perangkat Lunak".
  { titles: ["Rekayasa Perangkat Lunak"], archive: ["rpl"] },
  { titles: ["Sistem Digital"], common: ["sisdig"] },
  { titles: ["Sistem Informasi Geografis"], archive: ["sig"] },
  { titles: ["Sistem Operasi"], archive: ["sp"], common: ["sisop"] },
  { titles: ["Sistem Pakar"], archive: ["sp"] },
  { titles: ["Sistem Pendukung Keputusan"], archive: ["spk"] },
  { titles: ["Skripsi", "Tugas Akhir"], book: ["ta"] },
  { titles: ["Teknologi Informasi Kontemporer"], archive: ["tik"] },
  { titles: ["Temu Balik Informasi", "Temu Kembali Informasi"], archive: ["stbi"] },
  {
    titles: ["Teori Bahasa dan Otomata", "Bahasa dan Otomata"],
    archive: ["basot"],
    common: ["tbo"],
  },
  {
    titles: [
      "Workshop Rekayasa Perangkat Lunak",
      "Workshop Implementasi Rancangan Perangkat Lunak",
    ],
    archive: ["wrpl", "wirpl"],
  },
];

/** Lowercase words of a course name, without accents or punctuation. */
export function normalizeCourseName(value: string): string {
  return value
    .normalize("NFKD")
    .replaceAll(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("id")
    .replaceAll(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

const rows = shortNameRows.map(({ titles, archive = [], book = [], common = [] }) => ({
  titles,
  names: titles.map(normalizeCourseName),
  shorts: [...archive, ...book, ...common],
}));

type OtherNames = {
  /** Other names of this very course, such as "jarkom" for Jaringan Komputer. */
  names: readonly string[];
  /** Other names of courses its titles mention, such as "basdat" for Praktikum Basis Data. */
  mentions: readonly string[];
};

const otherNamesByTitle = new Map<string, OtherNames>();

/** The other names of the course that goes by `titles`, in any language. */
export function otherCourseNames(titles: readonly string[]): OtherNames {
  const key = titles.join("\n");
  const cached = otherNamesByTitle.get(key);
  if (cached) return cached;

  const ownTitleSet = new Set(titles.map(normalizeCourseName));
  const names = rows.flatMap((row) =>
    row.names.some((name) => ownTitleSet.has(name)) ? [...row.names, ...row.shorts] : [],
  );
  const texts = [...ownTitleSet, ...names].map((name) => ` ${name} `);
  const mentioned = (name: string) => texts.some((text) => text.includes(` ${name} `));
  const mentions = rows.flatMap((row) =>
    row.names.some(mentioned) ? [...row.names, ...row.shorts] : [],
  );
  const result = {
    names: [...new Set(names)].filter((name) => !ownTitleSet.has(name)),
    mentions: [...new Set(mentions)].filter((name) => !mentioned(name)),
  };
  otherNamesByTitle.set(key, result);
  return result;
}

/** Lowercase titles of the courses with a short name that starts with `query`. */
export function titlesByShortName(query: string): string[] {
  const start = normalizeCourseName(query);
  if (start.length < 2) return [];
  return rows.flatMap((row) =>
    row.shorts.some((short) => short.startsWith(start))
      ? row.titles.map((title) => title.toLocaleLowerCase("id"))
      : [],
  );
}
