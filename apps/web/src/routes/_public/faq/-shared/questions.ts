/** The FAQ content as English keys of the `faq` message namespace, shared by the page and its structured data. */
export const sections = [
  { id: "graduation", title: "Credits & Graduation" },
  { id: "curriculum", title: "Curriculum & Specializations" },
  { id: "thesis", title: "Thesis / Tugas Akhir (TA)" },
  { id: "transition", title: "Transition Rules (Curriculum 2021 to 2026)" },
] as const;

export type SectionId = (typeof sections)[number]["id"];

/** Names a question in links: `/faq?tanya=how-long-is-the-study-period`. */
export function questionSlug(question: string) {
  return question
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/g, "-")
    .replaceAll(/^-|-$/g, "");
}

export const questions: { section: SectionId; question: string; answer: string }[] = [
  {
    section: "graduation",
    question: "How many SKS are needed to graduate?",
    answer:
      "You need a minimum of 144 SKS. In the 2026 curriculum that is 109 compulsory, 9–15 specialization compulsory, and 20–26 elective credits. In the 2021 curriculum it is 104 compulsory and at least 40 elective credits.",
  },
  {
    section: "graduation",
    question: "How long is the study period?",
    answer: "The normal duration is 4 years, with a maximum limit of 7 academic years.",
  },
  {
    section: "graduation",
    question: "How many SKS can I take per semester?",
    answer:
      "The maximum credit load depends on your previous semester's IP and can be 24, 20, 15, or 12 SKS.",
  },
  {
    section: "graduation",
    question: "What are the yudisium requirements?",
    answer:
      "Complete all required courses and the TA, earn at least 144 SKS with an IPK of at least 2.00, have no E grades, keep D grades at or below 25%, and earn at least a C in religion, Pancasila, civics, Indonesian, and KKN.",
  },
  {
    section: "graduation",
    question: "What graduation predicates are used?",
    answer:
      "The predicates are Summa Cumlaude, Magna Cumlaude, and Cumlaude (each with a 10-semester limit), then lower tiers.",
  },
  {
    section: "graduation",
    question: "Can I take academic leave?",
    answer:
      "Yes. You may take up to 2 semesters of leave starting from semester 5, as long as you aren’t currently taking your TA.",
  },
  {
    section: "graduation",
    question: "What happens if I fail a course?",
    answer:
      "You must retake a compulsory course with an E grade; the highest grade is used. Elective course cancellations are capped at 10%.",
  },
  {
    section: "graduation",
    question: "What is the fast-track option?",
    answer:
      "Students with 120 SKS can apply in semester 6, complete their S1 by semester 8, and finish the total program within a maximum of 10 semesters.",
  },
  {
    section: "graduation",
    question: "What extra requirement applies to the International Class?",
    answer:
      "Students must complete at least one international exposure activity lasting a minimum of 2 days.",
  },
  {
    section: "curriculum",
    question: "What specializations are available?",
    answer:
      "6 specializations are available: Intelligent Computing, Artificial Intelligence (AI), Computing Infrastructure, Data Analysis, Software Engineering, and Digital Entrepreneurship.",
  },
  {
    section: "curriculum",
    question: "When do I choose a specialization?",
    answer: "You must select your specialization at the start of semester 4.",
  },
  {
    section: "curriculum",
    question: "How many specialization and elective credits are required?",
    answer:
      "In the 2026 curriculum, you need 9–15 SKS for specialization compulsory courses and 20–26 SKS for general electives. In the 2021 curriculum, you need at least 40 SKS of electives.",
  },
  {
    section: "curriculum",
    question: "What is the Capstone Project?",
    answer:
      "It is a 3 SKS team-based MVP course taken in semester 5. Software Engineering Methods is a prerequisite.",
  },
  {
    section: "curriculum",
    question: "What is Kerja Praktik (internship)?",
    answer:
      "Kerja Praktik is a 4 SKS compulsory internship. From semester 6, you can add an optional 4, 8, 12, or 16 SKS internship for up to 20 SKS total.",
  },
  {
    section: "curriculum",
    question: "What about KKN?",
    answer:
      "KKN-PPM is 4 SKS. Before leaving for KKN, you must take Health Literacy, Community Communication, and Knowledge Management.",
  },
  {
    section: "curriculum",
    question: "Are MBKM activities still recognized?",
    answer:
      "Recognition is limited to internships, certifications, competitions, and student exchanges.",
  },
  {
    section: "thesis",
    question: "Is a thesis required?",
    answer: "Yes. A final project (TA) worth 9 SKS is a mandatory graduation requirement.",
  },
  {
    section: "thesis",
    question: "What are the TA stages?",
    answer: "The process has 3 stages: Proposal (2 SKS), Seminar (1 SKS), and TA (6 SKS).",
  },
  {
    section: "thesis",
    question: "When can I start?",
    answer:
      "You can start the proposal in semester 6. The seminar must follow at least one semester later, and you can take the TA at the same time as the seminar.",
  },
  {
    section: "thesis",
    question: "What types of TA are allowed?",
    answer:
      "You can choose an academic scientific thesis, product innovation, collaborative project, industry project, or scientific publication.",
  },
  {
    section: "thesis",
    question: "Can TA be non-skripsi?",
    answer:
      "Yes. The faculty allows publications, project-based work, prototypes, industry projects, and equivalent forms.",
  },
  {
    section: "transition",
    question: "Who does Kurikulum 2026 apply to?",
    answer:
      "It applies to the 2026 cohort onward. It isn’t mandatory for the 2025 cohort or earlier.",
  },
  {
    section: "transition",
    question: "Can older cohorts take 2026 courses?",
    answer:
      "Yes. All courses in the 2026 curriculum are open to all active students starting in the odd semester of the 2026/2027 academic year.",
  },
  {
    section: "transition",
    question: "What if a new compulsory course is added in 2026?",
    answer:
      "Courses that are compulsory in 2026 but weren’t compulsory in 2021 aren’t mandatory for students from the 2025 cohort and earlier.",
  },
  {
    section: "transition",
    question: "What if a 2021 compulsory course stays compulsory in 2026?",
    answer: "It is still mandatory for students from the 2025 cohort and earlier.",
  },
  {
    section: "transition",
    question: "What if a 2021 compulsory course becomes an elective in 2026?",
    answer: "It is no longer mandatory for students from the 2025 cohort and earlier.",
  },
  {
    section: "transition",
    question: "What if a 2021 elective becomes compulsory in 2026?",
    answer: "It is highly recommended, but not mandatory, for students from earlier cohorts.",
  },
  {
    section: "transition",
    question: "How are Wajib Minat (specialization) courses treated for older cohorts?",
    answer:
      "Specialization courses in the 2026 curriculum are treated as standard electives for the 2025 cohort and earlier.",
  },
  {
    section: "transition",
    question: "What happens if two 2021 courses merge into one 2026 course?",
    answer:
      "You can take either the original pair of 2021 courses or the new 2026 equivalent, canceling one old course. You can’t claim all 3 courses.",
  },
  {
    section: "transition",
    question: "What happens if one 2021 course splits into two 2026 courses?",
    answer: "You can claim either the single 2021 course or both of the new 2026 courses.",
  },
  {
    section: "transition",
    question: "How does the Statistics transition work?",
    answer:
      "Pengantar Statistika and Probabilitas & Proses Stokastika merged into Probabilitas dan Statistika (3 SKS). Passing either old course exempts you from the new one. If you need to retake one, you must take the new 3 SKS course.",
  },
];
