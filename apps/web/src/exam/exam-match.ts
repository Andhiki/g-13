import type { CurriculumCourse } from "@g13/domain/curricula";
import { normalizeCourseName } from "@/courses/short-names";
import { examCourseSummaries } from "./catalog";

type ExamCourseRef = { id: string; name: string };

/**
 * Exam archive entries whose upstream catalog row points to the wrong Drive folder.
 * `Algoritma dan Struktur Data` currently shares folder `1BfLH5KnuvC_5oUADnPU1seHRYFPAADqe`
 * with `Algoritma Genetika` and only holds `Algoritma Genetika` papers.
 */
export const EXCLUDED_EXAM_COURSE_IDS: ReadonlySet<string> = new Set([
  "1BfLH5KnuvC_5oUADnPU1seHRYFPAADqe:Algoritma dan Struktur Data",
]);

/**
 * Archive folders that hold a course's papers under another name, by normalized curriculum
 * title. A folder with the course's own title needs no entry and is listed before these.
 * Every entry rests on one of:
 *
 * - the 2021 to 2026 equivalences (Table 3.13 of the 2026 curriculum),
 * - the 2016 to 2021 equivalences (`docs/curriculum/sources/dcse-s1-ilkom-matakuliah-*.html`),
 * - file names in the folder that carry the course's title,
 * - a spelling or punctuation variant, or a typo in the folder's name.
 */
export const EXAM_FOLDERS_BY_TITLE: Readonly<Record<string, readonly string[]>> = {
  // One folder per religion.
  agama: ["Agama Islam", "Agama Katolik", "Agama Hindu"],
  // The 2016 curriculum split this course in two; the folder with its own name is a broken link.
  "algoritma dan struktur data": ["Pemrograman 2", "Algoritma Lanjut"],
  "algoritma terdistribusi dan pemrograman paralel": ["Algoritma Terdistribusi"],
  "aljabar linier fundamental": ["Aljabar Vektor dan Matriks"],
  "analisis algoritma dan kompleksitas": ["Desain dan Analisis Algoritma"],
  "audit dan forensik digital": ["Forensik Digital", "Audit Teknologi Informasi"],
  "bahasa dan otomata": ["Teori Bahasa & Otomata"],
  "fisika dasar 1": ["Fisika Dasar I"],
  "integral dan persamaan diferensial": [
    "Kalkulus Vektor dan Integral",
    "Persamaan Diferensial Elementer",
    "Kalkulus II",
  ],
  "internet of things dan aplikasinya": ["Pengantar Sistem Siber-Fisik"],
  "kalkulus 1": ["Kalkulus Dasar"],
  "kalkulus i": ["Kalkulus Dasar"],
  "kimia dasar 1": ["Kimia Dasar"],
  "kriptografi dan keamanan informasi": ["Kriptografi dan Keamanan Jaringan"],
  "manajemen proyek teknologi informasi": ["Project Management"],
  "metode rekayasa perangkat lunak": ["Pengembangan Perangkat Lunak"],
  "metodologi penelitian ilmu komputer": ["Metode Penelitian"],
  "pembelajaran mesin mendalam": ["Jaringan Syaraf Tiruan"],
  "pemodelan simulasi": ["Antrian dan Simulasi"],
  pemrograman: ["Pemrograman 1"],
  "penambangan data": ["Data Sains"],
  "pengembangan aplikasi mobile": ["Pengembangan Perangkat Lunak berbasis Platform"],
  "pengembangan startup digital": [
    "Ventura Digiral dan Inovasi Bisnis",
    "Enterpreneurship dan Success Skills",
  ],
  "penglihatan komputer dan analisis citra": ["Penglihatan Komputer dan Analisis Visual"],
  "penulisan akademik dan etika": ["Penulisan Karya Ilmiah", "Bahasa Indonesia dan Etika Ilmiah"],
  "penulisan dan integritas akademik": [
    "Penulisan Karya Ilmiah",
    "Bahasa Indonesia dan Etika Ilmiah",
  ],
  // One shared folder; its file names start with PASD, PBasdat, PPemrog, PJarkom or PSO.
  "praktikum algoritma dan struktur data": ["Praktikum"],
  "praktikum basis data": ["Praktikum"],
  "praktikum pemrograman": ["Praktikum"],
  "praktikum sistem komputer dan jaringan": ["Praktikum"],
  "praktikum sistem operasi dan jaringan": ["Praktikum"],
  "probabilitas dan proses stokastika": ["Probabilitas dan Statistik"],
  "probabilitas dan statistika": ["Probabilitas dan Statistik", "Pengantar Statistika"],
  "proyek rekayasa perangkat lunak": ["Proyek Capstone"],
  "simulasi sains": ["Antrian dan Simulasi"],
  "sistem operasi": ["Sistem Pengoperasian"],
  "temu balik informasi": ["Sistem Temu Kembali Informasi"],
  "temu kembali informasi": ["Sistem Temu Kembali Informasi"],
  "teori bahasa dan otomata": ["Teori Bahasa & Otomata"],
  "ventura digital dan inovasi bisnis": ["Ventura Digiral dan Inovasi Bisnis"],
  "workshop implementasi rancangan perangkat lunak": ["Workshop Rekayasa Perangkat Lunak"],
};

/** Curriculum titles, in lowercase, whose papers are in the archive folder named `folder`. */
export function examFolderTitles(folder: string): string[] {
  return Object.entries(EXAM_FOLDERS_BY_TITLE)
    .filter(([, folders]) => folders.includes(folder))
    .map(([title]) => title);
}

/**
 * The exam archive folders that certainly hold papers of a curriculum course: the one named
 * like the course in either language, then the ones listed in `EXAM_FOLDERS_BY_TITLE`.
 */
export function findExamCourses(
  course: Pick<CurriculumCourse, "title" | "englishTitle">,
  catalog: readonly ExamCourseRef[] = examCourseSummaries,
): ExamCourseRef[] {
  const usable = catalog.filter((entry) => !EXCLUDED_EXAM_COURSE_IDS.has(entry.id));
  const titles = new Set([course.title, course.englishTitle].map(normalizeCourseName));
  const named = usable.filter((entry) => titles.has(normalizeCourseName(entry.name)));
  const listed = (EXAM_FOLDERS_BY_TITLE[normalizeCourseName(course.title)] ?? []).flatMap((name) =>
    usable.filter((entry) => entry.name === name),
  );
  return [...new Set([...named, ...listed])];
}
