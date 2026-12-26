-- Corrections found by comparing every course of both editions with the PDFs in
-- docs/curriculum/sources. Page numbers are the printed ones.
-- D1 is the source of truth after the seed, so each statement changes a row only while it still
-- holds what migration 0012 seeded: a moderator's correction stays as it is.
-- 
-- 2021, table 3.27 (pp. 259, 260): the semester cells of these electives are merged. Three of them
-- are offered in semesters 4 and 6, and "Tren Penelitian RPL dan Data" in semester 5.
WITH `seeded` (`id`, `semester`) AS (
	VALUES ('MII21-2609', 5), ('MII21-2610', 6), ('MII21-2611', 7)
)
INSERT INTO `course_placements` (
	`curriculum_id`, `curriculum_course_id`, `position`, `section`, `label`, `group_name`,
	`group_kind`, `semester`, `semester_label`, `credits`, `prerequisite_raw`, `printed_page`, `pdf_page`
)
SELECT
	`p`.`curriculum_id`, `p`.`curriculum_course_id`, 1, `p`.`section`, `p`.`label`, `p`.`group_name`,
	`p`.`group_kind`, 6, '6', `p`.`credits`, `p`.`prerequisite_raw`, `p`.`printed_page`, `p`.`pdf_page`
FROM `course_placements` AS `p`
JOIN `seeded`
	ON `seeded`.`id` = `p`.`curriculum_course_id`
	AND `seeded`.`semester` = `p`.`semester`
WHERE `p`.`curriculum_id` = '2021'
	AND `p`.`position` = 0
	AND NOT EXISTS (
		SELECT 1 FROM `course_placements` AS `other`
		WHERE `other`.`curriculum_id` = `p`.`curriculum_id`
			AND `other`.`curriculum_course_id` = `p`.`curriculum_course_id`
			AND `other`.`position` <> 0
	);
--> statement-breakpoint
-- The seeded row then becomes the semester 4 one. The row above exists only where the seed was untouched.
WITH `seeded` (`id`, `semester`) AS (
	VALUES ('MII21-2609', 5), ('MII21-2610', 6), ('MII21-2611', 7)
)
UPDATE `course_placements`
SET `semester` = 4, `semester_label` = '4'
FROM `seeded`
WHERE `course_placements`.`curriculum_id` = '2021'
	AND `course_placements`.`curriculum_course_id` = `seeded`.`id`
	AND `course_placements`.`semester` = `seeded`.`semester`
	AND `course_placements`.`position` = 0
	AND (
		SELECT group_concat(`other`.`semester`) FROM `course_placements` AS `other`
		WHERE `other`.`curriculum_id` = '2021'
			AND `other`.`curriculum_course_id` = `seeded`.`id`
			AND `other`.`position` <> 0
	) = '6';
--> statement-breakpoint
UPDATE `course_placements`
SET `semester` = 5, `semester_label` = '5'
WHERE `curriculum_id` = '2021'
	AND `curriculum_course_id` = 'MII21-3510'
	AND `position` = 0
	AND `semester` = 7;
--> statement-breakpoint
-- 2021, p. 257: semester 4 prints two elective slots (3 and 2 credits), which the extraction merged
-- into one course with two placements. Make room in the listing order, then give the second its own row.
UPDATE `curriculum_courses`
SET `position` = `position` + 1
WHERE `curriculum_id` = '2021'
	AND `position` > (
		SELECT `position` FROM `curriculum_courses`
		WHERE `curriculum_id` = '2021' AND `id` = '2021-slot-9-s4'
	)
	AND EXISTS (
		SELECT 1 FROM `course_placements`
		WHERE `curriculum_id` = '2021' AND `curriculum_course_id` = '2021-slot-9-s4'
			AND `position` = 1 AND `semester` = 4 AND `credits` = 2
	);
--> statement-breakpoint
INSERT INTO `curriculum_courses` (
	`curriculum_id`, `id`, `position`, `course_id`, `code`, `title`, `english_title`, `syllabus`
)
SELECT '2021', '2021-slot-10-s4', `position` + 1, NULL, '', `title`, '3rd Elective Courses / Certification', NULL
FROM `curriculum_courses`
WHERE `curriculum_id` = '2021' AND `id` = '2021-slot-9-s4'
	AND EXISTS (
		SELECT 1 FROM `course_placements`
		WHERE `curriculum_id` = '2021' AND `curriculum_course_id` = '2021-slot-9-s4'
			AND `position` = 1 AND `semester` = 4 AND `credits` = 2
	);
--> statement-breakpoint
UPDATE `course_placements`
SET `curriculum_course_id` = '2021-slot-10-s4', `position` = 0
WHERE `curriculum_id` = '2021'
	AND `curriculum_course_id` = '2021-slot-9-s4'
	AND `position` = 1
	AND EXISTS (
		SELECT 1 FROM `curriculum_courses`
		WHERE `curriculum_id` = '2021' AND `id` = '2021-slot-10-s4'
	);
--> statement-breakpoint
-- 2021, p. 257: semester 6 prints five elective slots. The 9th, 3 credits, was missing.
UPDATE `curriculum_courses`
SET `position` = `position` + 1
WHERE `curriculum_id` = '2021'
	AND `position` > (
		SELECT `position` FROM `curriculum_courses`
		WHERE `curriculum_id` = '2021' AND `id` = '2021-slot-6-s6'
	)
	AND (
		SELECT count(*) FROM `course_placements`
		WHERE `curriculum_id` = '2021' AND `label` = 'Slot pilihan' AND `semester` = 6
	) = 4;
--> statement-breakpoint
INSERT INTO `curriculum_courses` (
	`curriculum_id`, `id`, `position`, `course_id`, `code`, `title`, `english_title`, `syllabus`
)
SELECT '2021', '2021-slot-10-s6', `position` + 1, NULL, '', `title`, '9th Elective Courses / MBKM', NULL
FROM `curriculum_courses`
WHERE `curriculum_id` = '2021' AND `id` = '2021-slot-6-s6'
	AND (
		SELECT count(*) FROM `course_placements`
		WHERE `curriculum_id` = '2021' AND `label` = 'Slot pilihan' AND `semester` = 6
	) = 4;
--> statement-breakpoint
INSERT INTO `course_placements` (
	`curriculum_id`, `curriculum_course_id`, `position`, `section`, `label`, `group_name`,
	`group_kind`, `semester`, `semester_label`, `credits`, `prerequisite_raw`, `printed_page`, `pdf_page`
)
SELECT '2021', `id`, 0, 'core', 'Slot pilihan', '', 'none', 6, '6', 3, '', 257, 272
FROM `curriculum_courses`
WHERE `curriculum_id` = '2021' AND `id` = '2021-slot-10-s6';
--> statement-breakpoint
-- Slots are placeholders, so the roadmap leaves them out of the required courses.
UPDATE `curricula`
SET `academic_rules` = json_insert(`academic_rules`, '$.excludedCoreIds[#]', '2021-slot-10-s4')
WHERE `id` = '2021'
	AND EXISTS (
		SELECT 1 FROM `curriculum_courses`
		WHERE `curriculum_id` = '2021' AND `id` = '2021-slot-10-s4'
	);
--> statement-breakpoint
UPDATE `curricula`
SET `academic_rules` = json_insert(`academic_rules`, '$.excludedCoreIds[#]', '2021-slot-10-s6')
WHERE `id` = '2021'
	AND EXISTS (
		SELECT 1 FROM `curriculum_courses`
		WHERE `curriculum_id` = '2021' AND `id` = '2021-slot-10-s6'
	);
--> statement-breakpoint
-- 2026, p. 170: "Diambil sebelum pemberangkatan KKN" is one merged cell for all four KKN rows. Only the
-- first had it.
UPDATE `course_placements`
SET `prerequisite_raw` = 'Diambil sebelum pemberangkatan KKN'
WHERE `curriculum_id` = '2026'
	AND `curriculum_course_id` IN ('UNKU260014', 'UNKU260015', 'UNKU260016')
	AND `prerequisite_raw` = '';
--> statement-breakpoint
-- Prerequisites the books print under a shortened, misspelled or English name, which matched no title:
-- 2026 pp. 169 to 171, 2021 pp. 256 to 260. A Tugas Akhir may start together with its seminar (2026 p. 191).
-- Praktikum Algoritma dan Struktur Data has an empty cell in the 2021 table (p. 256); its syllabus (p. 305)
-- and the course map (p. 243) both give Algoritma dan Struktur Data*.
-- A link counts only while the printed text is unchanged, and an existing link keeps its timing.
WITH `printed` (`curriculum_id`, `id`, `prerequisite_id`, `timing`, `position`, `raw`) AS (
	VALUES
	('2026', 'PACS262309', 'PAKF262103', 'before', 0, 'Kalkulus I* dan Aljabar Vektor dan Matriks*'),
	('2026', 'PACS262309', 'PACS262101', 'before', 1, 'Kalkulus I* dan Aljabar Vektor dan Matriks*'),
	('2026', 'PACS262525', 'PACS262411', 'before', 0, 'Metode RPL (4)'),
	('2026', 'PACS262517', 'PACS262206', 'before', 0, 'Probabilitas dan Statistik'),
	('2026', 'PACS262701', 'PACS262611', 'before', 0, 'Final Project Proposal'),
	('2026', 'PACS262702', 'PACS262701', 'concurrent', 0, 'Final Project Seminar'),
	('2021', 'MII21-1204', 'MII21-1203', 'concurrent', 0, ''),
	('2021', 'MII21-2202', 'MII21-1002', 'before', 0, 'Logika Informatika (1) Matematika Diskrit (2)*'),
	('2021', 'MII21-2202', 'MII21-1006', 'concurrent', 1, 'Logika Informatika (1) Matematika Diskrit (2)*'),
	('2021', 'MII21-2203', 'MII21-1005', 'concurrent', 0, 'Integral dan PDE (2)*, Aljabar Linier Fndmt. (1)'),
	('2021', 'MII21-2203', 'MII21-1001', 'before', 1, 'Integral dan PDE (2)*, Aljabar Linier Fndmt. (1)'),
	('2021', 'MII21-3501', 'MII21-2504', 'before', 0, 'Workshop Implementasi RPL (4)'),
	('2021', 'MII21-3203', 'MII21-2001', 'before', 0, 'Probabilitas dan Proses Stokastik (3)'),
	('2021', 'MII21-3601', 'MII21-2602', 'concurrent', 1, 'Organisasi dan Arsitektur Komputer (2), Sistem Pengoperasioan (3)*'),
	('2021', 'MII21-2609', 'MII21-2602', 'before', 1, 'Organisasi dan Arsitektur Komputer (2), Sistem Pengoperasioan (3)'),
	('2021', 'MII21-3405', 'MII21-2401', 'before', 0, 'Kecerdasan Artifisial (Semester 3)'),
	('2021', 'MII21-3407', 'MII21-2401', 'before', 0, 'Kecerdasan Artifisial (Semester 3)')
)
INSERT OR IGNORE INTO `curriculum_prerequisites` (
	`curriculum_id`, `curriculum_course_id`, `prerequisite_id`, `timing`, `position`
)
SELECT `curriculum_id`, `id`, `prerequisite_id`, `timing`, `position`
FROM `printed`
WHERE EXISTS (
		SELECT 1 FROM `course_placements`
		WHERE `course_placements`.`curriculum_id` = `printed`.`curriculum_id`
			AND `course_placements`.`curriculum_course_id` = `printed`.`id`
			AND `course_placements`.`prerequisite_raw` = `printed`.`raw`
	)
	AND EXISTS (
		SELECT 1 FROM `curriculum_courses`
		WHERE `curriculum_courses`.`curriculum_id` = `printed`.`curriculum_id`
			AND `curriculum_courses`.`id` = `printed`.`prerequisite_id`
	);
--> statement-breakpoint
-- 2026, pp. 173 and 218: a line break left a space inside "Co-Intelligent".
UPDATE `curriculum_courses`
SET `title` = replace(`title`, 'Co- Intelligent', 'Co-Intelligent')
WHERE `curriculum_id` = '2026' AND `id` = 'PACS262511';
--> statement-breakpoint
UPDATE `courses`
SET `name_id` = replace(`name_id`, 'Co- Intelligent', 'Co-Intelligent')
WHERE `id` = 'PACS262511';
--> statement-breakpoint
-- Syllabus text the extraction broke, on the JSON text as in the previous syllabus migration: a space
-- after a hyphen at a line break (also inside links), the last line of a reference when it held only
-- digits, a lone "-" stored as a reference, and one missing reference and two missing objectives
-- (2021 pp. 294, 295 and 343).
WITH `broken` (`curriculum_id`, `id`, `found`, `printed`) AS (
	VALUES
	('2021', 'MII21-1002', 'Aturan- aturan', 'Aturan-aturan'),
	('2021', 'MII21-1005', 'non- homogeneous', 'non-homogeneous'),
	('2021', 'MII21-1006', 'inklusi- eksklusi', 'inklusi-eksklusi'),
	('2021', 'MII21-2001', 'ISBN- 10', 'ISBN-10'),
	('2021', 'MII21-2501', 'McGraw- Hill', 'McGraw-Hill'),
	('2021', 'MII21-2603', 'main- memory', 'main-memory'),
	('2021', 'MII21-2605', '981- 15', '981-15'),
	('2021', 'MII21-3206', 'ISBN- 13', 'ISBN-13'),
	('2021', 'MII21-3207', 'depth- first', 'depth-first'),
	('2021', 'MII21-3407', '978-0- 470', '978-0-470'),
	('2021', 'MII21-3509', '60566- 758', '60566-758'),
	('2021', 'MII21-3510', 'software- development/', 'software-development/'),
	('2021', 'MII21-3012', 'anyone- can', 'anyone-can'),
	('2021', 'MII21-3016', 'Edition- Paul', 'Edition-Paul'),
	('2021', 'MII21-3032', 'anyone- can', 'anyone-can'),
	('2021', 'MII21-3042', 'sources- anyone', 'sources-anyone'),
	('2021', 'MII21-3013', 'Software%20Developme nt.pdf', 'Software%20Development.pdf'),
	('2021', 'MII21-1204', 'McGraw-Hill, ISBN:"', 'McGraw-Hill, ISBN: 9780073523408."'),
	('2021', 'MII21-2201', 'McGraw-Hill, ISBN:"', 'McGraw-Hill, ISBN: 9780073523408."'),
	('2021', 'MII21-2003', 'Wiley, ISBN-13 978-"', 'Wiley, ISBN-13 978-1119191834"'),
	('2021', 'MII21-2402', 'ISBN1493938436,"', 'ISBN1493938436, 9781493938438"'),
	('2021', 'MII21-2601', 'Pearson, ISBN-13978-"', 'Pearson, ISBN-13978-9356061316"'),
	('2021', 'MII21-2602', 'Pearson, ISBN-13:"', 'Pearson, ISBN-13: 9780137618880"'),
	('2021', 'MII21-3002', 'Centrum Press, ISBN:"', 'Centrum Press, ISBN: 9789350843376"'),
	('2021', 'MII21-3202', 'Prentice Hall, ISBN-13: 978-"', 'Prentice Hall, ISBN-13: 978-0133778847"'),
	('2021', 'MII21-3205', 'Mdpi AG, ISBN-13978-"', 'Mdpi AG, ISBN-13978-3036505886"'),
	('2021', 'MII21-3406', 'Wiley, ISBN-13 978-"', 'Wiley, ISBN-13 978-0470433744"'),
	('2021', 'MII21-3512', 'O''Reilly Media; 1st edition,"', 'O''Reilly Media; 1st edition, 2019"'),
	('2021', 'MII21-4001', 'Centrum Press, ISBN:"', 'Centrum Press, ISBN: 9789350843376."'),
	('2021', 'MII21-4002', 'Centrum Press, ISBN:"', 'Centrum Press, ISBN: 9789350843376."'),
	('2021', 'MII21-4003', 'Centrum Press, ISBN:"', 'Centrum Press, ISBN: 9789350843376"'),
	('2021', 'MII21-4019', 'Prentice Hall, ISBN:"', 'Prentice Hall, ISBN: 9780131742277."'),
	('2021', 'MII21-3052', '"references":["-"]', '"references":[]'),
	('2021', 'MII21-3053', '"references":["-"]', '"references":[]'),
	('2021', 'MII21-3051', '"references":["-"]', '"references":[]'),
	('2021', 'MII21-3034', '"references":["-"]', '"references":[]'),
	('2021', 'MII21-3072', '"references":["-"]', '"references":[]'),
	('2021', 'UNU22-2001', 'YogyakartaKomunikasi Masyarakat.', 'Yogyakarta.'),
	('2021', 'MII21-3076', 'Publish What You Fund."]', 'Publish What You Fund.","Krause, Monica. 2014. The Good Project: Humanitarian Relief NGOs and the Fragmentation of Reasons. The University of Chicago Press, Chicago."]'),
	('2021', 'UNU22-2011', '"description":""', '"description":"Mengembangkan karakter manusia Pancasilais dalam pemikiran, sikap, dan tindakan."'),
	('2021', 'MMM-1101', '"description":""', '"description":"1. Mahasiswa mampu dan mahir dalam menyelesaikan soal-soal yang berkaitan dengan sifat-sifat bilangan real, memahami pengertian fungsi. Mahasiswa mampu dan mahir dalam hitung limit dan derivatif, serta dapat mengaplikasikannya."'),
	('2026', 'PAKF262103', 'sifat- sifatnya', 'sifat-sifatnya'),
	('2026', 'PACS262103', 'McGraw- Hill', 'McGraw-Hill'),
	('2026', 'PACS262205', 'McGraw- Hill', 'McGraw-Hill'),
	('2026', 'PACS262302', 'McGraw- Hill', 'McGraw-Hill'),
	('2026', 'PACS262308', 'Diffie- Hellman', 'Diffie-Hellman'),
	('2026', 'PACS262313', 'Two- Level', 'Two-Level'),
	('2026', 'PACS262314', 'Push- down', 'Push-down'),
	('2026', 'PACS262404', 'context- free', 'context-free'),
	('2026', 'PACS262405', 'Multi- Sided', 'Multi-Sided'),
	('2026', 'PACS262413', 'K- nearest', 'K-nearest'),
	('2026', 'PACS262518', 'N- gram', 'N-gram'),
	('2026', 'PACS262520', 'back- end', 'back-end'),
	('2026', 'PACS262610', 'Career-as- Venture', 'Career-as-Venture'),
	('2026', 'UNKU260014', 'KKN- PPM', 'KKN-PPM'),
	('2026', 'UNKU260011', 'https: //', 'https://'),
	('2026', 'PACS262423', '(Future of Business and Finance). ISBN:"', '(Future of Business and Finance). ISBN: 9783030539139."'),
	('2026', 'PACS262511', 'Abingdon: Routledge. ISBN:"', 'Abingdon: Routledge. ISBN: 9781032500003."'),
	('2026', 'PACS262512', 'Harvard University Press.ISBN-13:"', 'Harvard University Press.ISBN-13: 9780674258440."'),
	('2026', 'UNKU260012', '"references":["-"]', '"references":[]')
)
UPDATE `curriculum_courses`
SET `syllabus` = replace(`syllabus`, `broken`.`found`, `broken`.`printed`)
FROM `broken`
WHERE `curriculum_courses`.`curriculum_id` = `broken`.`curriculum_id`
	AND `curriculum_courses`.`id` = `broken`.`id`
	AND instr(`syllabus`, `broken`.`found`) > 0;
--> statement-breakpoint
-- An UPDATE FROM changes a course once, so a second fix in the same course needs its own statement.
WITH `broken` (`curriculum_id`, `id`, `found`, `printed`) AS (
	VALUES
	('2021', 'MII21-1005', '0- 534', '0-534'),
	('2021', 'MII21-1006', 'McGraw-Hill. ISBN-13978-"', 'McGraw-Hill. ISBN-13978-1259676512."'),
	('2021', 'MII21-2402', 'Manning Publications. ISBN:"', 'Manning Publications. ISBN: 9781617297717"'),
	('2021', 'MII21-3205', '"references":["-",', '"references":['),
	('2026', 'PACS262205', 'Adelson- Velsky', 'Adelson-Velsky'),
	('2026', 'PACS262413', 'bias- variance', 'bias-variance')
)
UPDATE `curriculum_courses`
SET `syllabus` = replace(`syllabus`, `broken`.`found`, `broken`.`printed`)
FROM `broken`
WHERE `curriculum_courses`.`curriculum_id` = `broken`.`curriculum_id`
	AND `curriculum_courses`.`id` = `broken`.`id`
	AND instr(`syllabus`, `broken`.`found`) > 0;
--> statement-breakpoint
-- Two references of Sains dan Inovasi start with an invisible word joiner.
UPDATE `curriculum_courses`
SET `syllabus` = replace(`syllabus`, char(8288), '')
WHERE `curriculum_id` = '2026' AND `id` = 'PAKF262101' AND instr(`syllabus`, char(8288)) > 0;
--> statement-breakpoint
-- 2021 courses whose syllabus was left out: p. 323 prints code MII21-3603 over two courses, and this is the
-- one whose title matches; p. 318 misprints MII21-3511 as "MMI-3511"; p. 336 has no "Silabus" label.
WITH `printed` (`id`, `syllabus`) AS (
	VALUES
	('MII21-3603', '{"title":"Lingkungan Cerdas dan Intelijen (3 SKS)","description":"","syllabus":"1. Pengantar intelligent environment dan pervasive computing 2. Activity recognition in a smart home 3. Smart Home Automation and Development 4. Smart Grid: Pengelolaan energi listrik kota secara efisien 5. Intelligent air quality monitoring 6. Intelligent water quality monitoring 7. Intelligent traffic management 8. Smart Inventory and Tracking 9. Intelligent Farming 10. Intelligent Classroom and learning management.","references":["Prasant Kumar Pattnik, Suneeta Mohanty, et.al, 2020, Smart Healthcare Analytics in IoT Enabled Environment (Intelligent Systems Reference Library Book 178), Springer."],"printedPage":323,"pdfPage":338}'),
	('MII21-3511', '{"title":"Pemodelan Jaringan Komunitas Digital (3 SKS)","description":"","syllabus":"Digital Society, Web Graph, LDA, LSA, Social Network, Deteksi Komunitas, Topik Modelling, studi kasus.","references":["Anthony Bonato, Pawel Pralat, Andrei, Algorithm and Models for the web Graph: 15th international workshop, Springer.","KH Luke, Innovation for Community Services, 2019, SpringerLink."],"printedPage":318,"pdfPage":333}'),
	('MII21-3040', '{"title":"Spesifikasi Riset Inovasi Mahasiswa (2 SKS)","description":"","syllabus":"Mahasiswa diharapkan dapat memiliki passion untuk mewujudkan karya besar yang dilombakan di tingkat internasional atau karya dari ide yang inovatif dan menjabarkan ide tersebut kedalam bagian yang lebih kecil sehingga terlihatlah setiap proses yang akan dilakukan.","references":["Goodman, Jasmin M. 2019. Research and Publication Planner: The Graduate Student’s Guide to Publishing Academic Research. J. Michelle Group.","Cavalier, Darlene., Hoofman, Catherine. & Cooper, Caren. 2020. The Field Guide to Citizen Science: How You Can Contribute to Scientific Research and Make a Difference. Timber Press, Portland, Oregon."],"printedPage":336,"pdfPage":351}')
)
UPDATE `curriculum_courses`
SET `syllabus` = `printed`.`syllabus`
FROM `printed`
WHERE `curriculum_courses`.`curriculum_id` = '2021'
	AND `curriculum_courses`.`id` = `printed`.`id`
	AND `curriculum_courses`.`syllabus` IS NULL;
