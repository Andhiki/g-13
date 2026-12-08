-- 2026 Magang is taken together with Kerja Praktik ("diambil bersamaan dengan mata kuliah kerja
-- praktik", PDF p. 219). In the activity table the `*` on Kerja Praktik means "same package", not
-- "taken before" as in the semester tables, so every Magang tier may share its semester.
UPDATE `curriculum_prerequisites`
SET `timing` = 'concurrent'
WHERE `curriculum_id` = '2026'
  AND `prerequisite_id` = 'PACS262605'
  AND `curriculum_course_id` IN ('PACS262606', 'PACS262607', 'PACS262608', 'PACS262609');
