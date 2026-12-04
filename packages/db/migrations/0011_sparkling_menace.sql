CREATE INDEX `courses_deleted_name_id_idx` ON `courses` (`deleted_at`,`name_id`,`id`);--> statement-breakpoint
CREATE INDEX `courses_deleted_name_en_idx` ON `courses` (`deleted_at`,`name_en`,`id`);--> statement-breakpoint
CREATE INDEX `reviews_lecturer_status_deleted_idx` ON `reviews` (`lecturer_id`,`status`,`deleted_at`);--> statement-breakpoint
CREATE INDEX `reviews_course_idx` ON `reviews` (`course_id`);