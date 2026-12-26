-- Which prerequisites a course meets once it was taken, even without a pass.
-- 2021 (rev. 2023), printed p. 258: every prerequisite "harus telah diikuti oleh mahasiswa sampai
-- dengan ujian akhir".
UPDATE `curricula`
SET `academic_rules` = json_set(`academic_rules`, '$.scheduling.takenPrerequisites', 'all')
WHERE `id` = '2021';
--> statement-breakpoint
-- 2026, printed p. 170: "*) Mata kuliah prasyarat sudah pernah diambil sebelumnya (tidak harus
-- lulus)." These are the starred prerequisites of the semester tables, printed pp. 168-169. The star
-- on Kerja Praktik in the activity table means "same package" instead (migration 0014).
UPDATE `curricula`
SET `academic_rules` = json_set(
	`academic_rules`,
	'$.scheduling.takenPrerequisites',
	json('[{"source":"PAKF262105","target":"PAKF262106"},{"source":"PAKF262103","target":"PACS262309"},{"source":"PACS262101","target":"PACS262309"},{"source":"PACS262304","target":"PACS262413"},{"source":"PACS262304","target":"PACS262424"}]')
)
WHERE `id` = '2026';
