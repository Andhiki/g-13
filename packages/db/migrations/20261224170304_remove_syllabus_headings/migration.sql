-- Clean-up of the syllabi migration 0012 seeded. Where a syllabus was the last one in its section,
-- the extraction kept the next section's heading (or the next course's title) as part of it.
-- Checked against both PDFs in docs/curriculum/sources. Only the stray text goes, so a syllabus
-- that no longer holds it is left as it is.
WITH `stray` (`curriculum_id`, `id`, `found`, `kept`) AS (
	VALUES
	('2021', 'UNU22-2011', ' II. Mata Kuliah Wajib Fakultas"', '"'),
	('2021', 'MKK-1101', ' III. Mata Kuliah Program Studi Ilmu Komputer"', '"'),
	('2021', 'MII21-4002', ' IV. Kelompok Mata Kuliah Lab Algoritma dan Komputasi"', '"'),
	('2021', 'MII21-3207', ' V. Kelompok Mata Kuliah Lab Sistem Cerdas"', '"'),
	('2021', 'MII21-3502', ' VII. Kelompok Mata Kuliah Lab Sistem Komputer dan Jaringan"', '"'),
	('2021', 'MII21-2611', ' VIII. Kelompok Mata Kuliah Pilihan Lab Elektronika dan Instrumentasi"', '"'),
	('2021', 'MII21-4022', ' X. Kelompok Mata Kuliah Pilihan Hard skill MBKM"', '"'),
	('2021', 'MII21-4034', ' XI. Kelompok Mata Kuliah Pilihan MBKM Magang atau Praktik Kerja"', '"'),
	('2021', 'MII21-3017', ' XII. Mata kuliah pilihan MBKM Asistensi Mengajar"', '"'),
	('2021', 'MII21-3023', ' XIII. Mata kuliah pilihan MBKM Studi/Proyek Independen"', '"'),
	('2021', 'MII21-3034', ' XIV. Mata kuliah pilihan MBKM Penelitian/Riset"', '"'),
	('2021', 'MII21-30452', ' XV. Kelompok Mata kuliah pilihan MBKM Proyek di Desa/KKNT"', '"'),
	('2021', 'MII21-3053', ' XVI. Kelompok Mata kuliah pilihan MBKM Kewirausahaan"', '"'),
	('2021', 'MII21-3069', ' XVII. Kelompok Mata kuliah pilihan MBKM Proyek Kemanusiaan"', '"'),
	('2021', 'UNU22-2012', ',"Bahasa Indonesia"]', ']'),
	('2021', 'MII21-2001', ',"Proposal Skripsi"]', ']'),
	('2026', 'PACS262605', ' MATA KULIAH WAJIB MINAT DAN PILIHAN"', '"'),
	('2026', 'PACS262530', ' Minat Analisis Data"', '"'),
	('2026', 'PACS262508', ' Minat Komputasi Cerdas"', '"'),
	('2026', 'PACS262517', ' Minat Kecerdasan Artifisial"', '"'),
	('2026', 'PACS262413', ' Minat Rekayasa Perangkat Lunak"', '"'),
	('2026', 'PACS262603', ' Minat Infrastruktur Komputasi"', '"'),
	('2026', 'PACS262519', ' Minat Wirausaha Digital"', '"'),
	('2026', 'PACS262510', ' MATA KULIAH PILIHAN AKTIVITAS DI LUAR PROGRAM STUDI"', '"')
)
UPDATE `curriculum_courses`
SET `syllabus` = replace(`syllabus`, `stray`.`found`, `stray`.`kept`)
FROM `stray`
WHERE `curriculum_courses`.`curriculum_id` = `stray`.`curriculum_id`
	AND `curriculum_courses`.`id` = `stray`.`id`
	AND instr(`syllabus`, `stray`.`found`) > 0;
--> statement-breakpoint
-- Pemrograman's third reference swallowed the pages between the two syllabus ranges (PDF p. 44 to 210).
UPDATE `curriculum_courses`
SET `syllabus` = json_set(
	`syllabus`,
	'$.references[2]',
	'Kernighan, B.W., & Dennis M. (2006). The C Programming Language (2nd ed.). Ritchie.'
)
WHERE `curriculum_id` = '2026'
	AND `id` = 'PAKF262105'
	AND json_extract(`syllabus`, '$.references[2]') LIKE 'Kernighan, B.W.,%Ritchie. internasional ASIIN.%';
