# Where the official books contradict themselves

Every course of both editions was compared with the PDFs in `sources/` on 2026-12-26. Clear
extraction errors were fixed by migration `20261226055304_match_official_books`. The cases below
are different: the book gives two answers, so the app keeps what the course table prints and
nothing here was changed. The study program can settle them.

Pages are the printed ones. "Table" is table 3.26 or 3.27 for 2021 and table 3.12 for 2026.

## Cases that students see

| Edition | Course                                                             | The table says                                                         | Elsewhere                                                                               | Effect in the app                           |
| ------- | ------------------------------------------------------------------ | ---------------------------------------------------------------------- | --------------------------------------------------------------------------------------- | ------------------------------------------- |
| 2021    | Sistem Digital                                                     | needs Algoritma dan Struktur Data, same semester (p. 256)              | needs Logika Informatika (map p. 243, syllabus p. 308)                                  | Every 2021 roadmap warns about the sequence |
| 2021    | Matematika Diskrit                                                 | no prerequisite (p. 256)                                               | needs Logika Informatika (pp. 241, 243, 249, 301)                                       | No prerequisite is shown                    |
| 2026    | Praktikum Pemrograman, Algoritma dan Struktur Data, and Basis Data | need their lecture course, printed in the same semester (pp. 168, 169) | the star means "taken before", and the map (p. 182) draws both in one semester          | Every 2026 roadmap warns about the sequence |
| 2026    | Temu Balik Informasi, PACS262422                                   | code PACS262422 (p. 171)                                               | syllabus printed under PACS262008 (p. 204)                                              | No syllabus is shown                        |
| 2021    | Tren Penelitian Sistem Cerdas, MII21-2410                          | code MII21-2410 (p. 259)                                               | syllabus printed under MII21-2403 (p. 317)                                              | No syllabus is shown                        |
| 2021    | Pengantar Blockchain, MII21-3608                                   | code MII21-3608 (p. 260)                                               | syllabus printed under MII21-3603, the code of Lingkungan Cerdas dan Intelijen (p. 323) | No syllabus is shown                        |

## 2021, revised 2023

- Metodologi Penelitian: 70 SKS (p. 257), 60 SKS in the syllabus (p. 302).
- Proposal Skripsi: the prerequisite has a star in one place and none in the other (pp. 257, 308);
  2 credits in the table, 3 in note h (p. 258).
- Skripsi: no prerequisite in the table (p. 257), Proposal in the syllabus (p. 309), Seminar in the
  map (p. 243).
- Organisasi dan Arsitektur Komputer: no prerequisite in the table, Logika Informatika in the map
  (p. 243).
- KKN: 96 SKS (p. 257), at least 100 SKS (p. 243).
- Credits that differ between table and syllabus: Bahasa dan Otomata 3 and 1 (p. 297), Analisis Big
  Data 3 and 2 (p. 317), Kapita Selekta RPLD 3 and 2 (p. 318), Manajemen Proyek TI 3 and 2
  (pp. 259, 318), Poster Ilmiah 2 and 3 (pp. 261, 337).
- Prerequisites that differ between table and syllabus: Pengantar Blockchain (pp. 260, 323). For
  Verifikasi Formal (p. 313), Audit dan Forensik Digital (p. 317), Manajemen Proyek TI (p. 318),
  Komputasi Awan (p. 323) and Pengembangan Pusat Komputasi Data (p. 324), only the star differs.
- Note e (p. 258) makes a certification mandatory. The app does not mention it.

## 2026

- Keterampilan Masa Depan: 3 credits (pp. 21, 169), 2 in the syllabus (p. 24).
- Kewarganegaraan: no prerequisite in the table, at least 65 SKS in the syllabus (p. 24).
- Penerapan Manajemen Pengetahuan: code UNKU260016 (p. 170), UNKU260017 (p. 21).
- Penulisan dan Integritas: 2 credits in the table, 3 in the map (p. 182).
- Kerja Praktik done between semesters 6 and 7: claimed in semester 6 (p. 13), in semester 7
  (p. 176). Page 12 asks for 80 SKS first, which the table does not mention.
- Who follows this curriculum: the 2026 cohort onward (p. 175), every active student (p. 191). The
  app follows p. 175.
- Prerequisites that differ between the table (pp. 171 to 173) and the syllabus (pp. 205 to 215):
  PACS262307, 310, 401, 402, 406, 408, 410, 415, 416, 417, 420, 502, 516, 518, 519, 520, 521, 601
  and 603. For example, the table asks Algoritma dan Struktur Data for 307, 310 and 417, and the
  syllabus asks only Pemrograman.

## Graduation rules

- Minimum IPK: 2.00 (2026 book, p. 16). The 2021 book asks 2.00 up to the 2021 cohort and 2.50 from
  the 2022 cohort (p. 24). The FAQ says 2.00.
- Credits per semester: at most 24, 20, 15 or 12 (2026 book, p. 16); ranges of 21 to 24, 18 to 21, 15
  to 18 and 12 to 15 (2021 book, p. 24). The FAQ follows the 2026 book.
