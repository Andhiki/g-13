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
 * Verified aliases from normalized curriculum course titles to exact exam catalog names.
 * Entries come from UGM Curriculum 2026 Table 3.13 equivalencies, spelling/punctuation
 * variants, or typos in the upstream archive folder names — each checked against the
 * actual paper filenames in the target archive folder.
 */
export const EXPLICIT_EXAM_ALIASES: Readonly<Record<string, string>> = {
  "aljabar linier fundamental": "Aljabar Vektor dan Matriks",
  "integral dan persamaan diferensial": "Kalkulus Vektor dan Integral",
  "probabilitas dan statistika": "Probabilitas dan Statistik",
  "probabilitas dan proses stokastika": "Probabilitas dan Statistik",
  "analisis algoritma dan kompleksitas": "Desain dan Analisis Algoritma",
  "workshop implementasi rancangan perangkat lunak": "Workshop Rekayasa Perangkat Lunak",
  "manajemen proyek teknologi informasi": "Project Management",
  "ventura digital dan inovasi bisnis": "Ventura Digiral dan Inovasi Bisnis",
  "pengembangan startup digital": "Ventura Digiral dan Inovasi Bisnis",
  "proyek rekayasa perangkat lunak": "Proyek Capstone",
  "teori bahasa dan otomata": "Teori Bahasa & Otomata",
  "bahasa dan otomata": "Teori Bahasa & Otomata",
  "penglihatan komputer dan analisis citra": "Penglihatan Komputer dan Analisis Visual",
  "pengembangan aplikasi mobile": "Pengembangan Perangkat Lunak berbasis Platform",
  "penambangan data": "Data Sains",
  "internet of things dan aplikasinya": "Pengantar Sistem Siber-Fisik",
  "sistem operasi": "Sistem Pengoperasian",
  "fisika dasar 1": "Fisika Dasar I",
  "kimia dasar 1": "Kimia Dasar",
  "kalkulus 1": "Kalkulus Dasar",
  "kalkulus i": "Kalkulus Dasar",
  pemrograman: "Pemrograman 1",
  "metodologi penelitian ilmu komputer": "Metode Penelitian",
  "temu kembali informasi": "Sistem Temu Kembali Informasi",
  "temu balik informasi": "Sistem Temu Kembali Informasi",
  "kriptografi dan keamanan informasi": "Kriptografi dan Keamanan Jaringan",
  "pemodelan simulasi": "Antrian dan Simulasi",
  "simulasi sains": "Antrian dan Simulasi",
};

/** Curriculum titles, in lowercase, whose papers are in the archive folder named `folder`. */
export function examFolderTitles(folder: string): string[] {
  return Object.entries(EXPLICIT_EXAM_ALIASES)
    .filter(([, target]) => target === folder)
    .map(([title]) => title);
}

function uniqueMatch(matches: ExamCourseRef[]): ExamCourseRef | null {
  const distinct = new Map(matches.map((entry) => [entry.id, entry]));
  return distinct.size === 1 ? ([...distinct.values()][0] ?? null) : null;
}

function matchByNormalizedName(
  candidates: readonly string[],
  byNormalizedName: Map<string, ExamCourseRef[]>,
): { match: ExamCourseRef | null; matchedAny: boolean } {
  const hits: ExamCourseRef[] = [];
  for (const candidate of candidates) {
    const matches = byNormalizedName.get(candidate);
    if (matches) hits.push(...matches);
  }
  return { match: uniqueMatch(hits), matchedAny: hits.length > 0 };
}

/**
 * Finds the unique exam archive course matching a curriculum course, or `null` when
 * there is no conservative exact/alias match or when multiple distinct folders match.
 */
export function findExamCourse(
  course: Pick<CurriculumCourse, "title" | "englishTitle">,
  catalog: readonly ExamCourseRef[] = examCourseSummaries,
): ExamCourseRef | null {
  const candidateSet = new Set<string>();
  for (const raw of [course.title, course.englishTitle]) {
    const normalized = normalizeCourseName(raw);
    if (normalized) candidateSet.add(normalized);
  }
  const candidates = [...candidateSet];
  if (candidates.length === 0) return null;

  const byNormalizedName = new Map<string, ExamCourseRef[]>();
  for (const entry of catalog) {
    if (EXCLUDED_EXAM_COURSE_IDS.has(entry.id)) continue;
    const key = normalizeCourseName(entry.name);
    if (!key) continue;
    const group = byNormalizedName.get(key) ?? [];
    group.push(entry);
    byNormalizedName.set(key, group);
  }

  const exact = matchByNormalizedName(candidates, byNormalizedName);
  if (exact.matchedAny) return exact.match;

  const aliasTargets = [
    ...new Set(
      candidates.flatMap((candidate) => {
        const target = EXPLICIT_EXAM_ALIASES[candidate];
        return target ? [normalizeCourseName(target)] : [];
      }),
    ),
  ];
  return matchByNormalizedName(aliasTargets, byNormalizedName).match;
}
