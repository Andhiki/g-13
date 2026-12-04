CREATE TABLE IF NOT EXISTS `announcements` (
	`id` text PRIMARY KEY NOT NULL,
	`variant` text DEFAULT 'primary' NOT NULL,
	`title_id` text NOT NULL,
	`title_en` text NOT NULL,
	`body_id` text NOT NULL,
	`body_en` text NOT NULL,
	`cta_open_in_new_tab` integer DEFAULT false NOT NULL,
	`cta_href` text,
	`cta_label_id` text,
	`cta_label_en` text,
	`starts_at` integer NOT NULL,
	`ends_at` integer,
	`countdown_at` integer,
	`enabled` integer DEFAULT true NOT NULL,
	`created_by_id` text,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`created_by_id`) REFERENCES `auth_user`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "announcements_variant" CHECK("announcements"."variant" in ('primary', 'error', 'neutral')),
	CONSTRAINT "announcements_window" CHECK("announcements"."ends_at" is null or "announcements"."ends_at" > "announcements"."starts_at")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `auth_account` (
	`id` text PRIMARY KEY NOT NULL,
	`account_id` text NOT NULL,
	`provider_id` text NOT NULL,
	`user_id` text NOT NULL,
	`access_token` text,
	`refresh_token` text,
	`id_token` text,
	`access_token_expires_at` integer,
	`refresh_token_expires_at` integer,
	`scope` text,
	`password` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `auth_user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `auth_account_user_idx` ON `auth_account` (`user_id`);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `auth_rate_limits` (
	`key` text PRIMARY KEY NOT NULL,
	`count` integer NOT NULL,
	`expires_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `auth_session` (
	`id` text PRIMARY KEY NOT NULL,
	`token` text NOT NULL,
	`user_id` text NOT NULL,
	`expires_at` integer NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`ip_address` text,
	`user_agent` text,
	FOREIGN KEY (`user_id`) REFERENCES `auth_user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS `auth_session_token_unique` ON `auth_session` (`token`);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `auth_session_user_idx` ON `auth_session` (`user_id`);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `auth_user` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`email` text NOT NULL,
	`email_verified` integer DEFAULT false NOT NULL,
	`image` text,
	`role` text DEFAULT 'user' NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS `auth_user_email_unique` ON `auth_user` (`email`);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `auth_verification` (
	`id` text PRIMARY KEY NOT NULL,
	`identifier` text NOT NULL,
	`value` text NOT NULL,
	`expires_at` integer NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `auth_verification_identifier_idx` ON `auth_verification` (`identifier`);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `courses` (
	`id` text PRIMARY KEY NOT NULL,
	`code` text NOT NULL,
	`name_id` text NOT NULL,
	`name_en` text NOT NULL,
	`deleted_at` integer
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `courses_deleted_idx` ON `courses` (`deleted_at`);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `learning_resources` (
	`id` text PRIMARY KEY NOT NULL,
	`title_id` text NOT NULL,
	`title_en` text NOT NULL,
	`description_id` text NOT NULL,
	`description_en` text NOT NULL,
	`url` text NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`deleted_at` integer,
	CONSTRAINT "learning_resources_url_scheme" CHECK("learning_resources"."url" like 'https://%')
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `learning_resources_visible_idx` ON `learning_resources` (`deleted_at`,`sort_order`);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `review_likes` (
	`review_id` text NOT NULL,
	`browser_id` text NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	PRIMARY KEY(`review_id`, `browser_id`),
	FOREIGN KEY (`review_id`) REFERENCES `reviews`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `review_likes_browser_id_idx` ON `review_likes` (`browser_id`);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `review_submission_limits` (
	`key` text PRIMARY KEY NOT NULL,
	`count` integer NOT NULL,
	`expires_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `review_submission_limits_expires_at_idx` ON `review_submission_limits` (`expires_at`);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `reviews` (
	`id` text PRIMARY KEY NOT NULL,
	`lecturer_id` text NOT NULL,
	`course_id` text NOT NULL,
	`term_label` text NOT NULL,
	`author_name` text NOT NULL,
	`clarity` integer NOT NULL,
	`support` integer NOT NULL,
	`organization` integer NOT NULL,
	`body` text NOT NULL,
	`status` text DEFAULT 'published' NOT NULL,
	`pending_reasons` text,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`deleted_at` integer,
	FOREIGN KEY (`lecturer_id`) REFERENCES `lecturers`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`course_id`) REFERENCES `courses`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "reviews_ratings_range" CHECK("reviews"."clarity" between 1 and 5 and "reviews"."support" between 1 and 5 and "reviews"."organization" between 1 and 5),
	CONSTRAINT "reviews_status_valid" CHECK("reviews"."status" in ('pending', 'published', 'hidden'))
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `reviews_lecturer_course_idx` ON `reviews` (`lecturer_id`,`course_id`);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `reviews_status_deleted_idx` ON `reviews` (`status`,`deleted_at`);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `lecturers` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`deleted_at` integer
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `lecturers_deleted_idx` ON `lecturers` (`deleted_at`);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `notification_events` (
	`id` text PRIMARY KEY NOT NULL,
	`type` text NOT NULL,
	`resource_type` text NOT NULL,
	`resource_id` text NOT NULL,
	`actor_id` text,
	`payload` text DEFAULT '{}' NOT NULL,
	`dedupe_key` text,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`actor_id`) REFERENCES `auth_user`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `notification_events_resource_idx` ON `notification_events` (`resource_type`,`resource_id`);--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS `notification_events_dedupe_key_unique` ON `notification_events` (`dedupe_key`);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `notifications` (
	`id` text PRIMARY KEY NOT NULL,
	`event_id` text NOT NULL,
	`recipient_id` text NOT NULL,
	`read_at` integer,
	`archived_at` integer,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`event_id`) REFERENCES `notification_events`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`recipient_id`) REFERENCES `auth_user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `notifications_inbox_idx` ON `notifications` (`recipient_id`,`archived_at`,`read_at`,`created_at`);--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS `notifications_event_recipient_unique` ON `notifications` (`event_id`,`recipient_id`);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `server_incidents` (
	`fingerprint` text PRIMARY KEY NOT NULL,
	`method` text NOT NULL,
	`path` text NOT NULL,
	`status` integer NOT NULL,
	`error_name` text,
	`first_seen_at` integer NOT NULL,
	`opened_at` integer NOT NULL,
	`last_seen_at` integer NOT NULL,
	`occurrences` integer NOT NULL,
	`discord_message_id` text,
	`message_updated_at` integer
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `theses` (
	`id` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`abstract` text,
	`abstract_en` text,
	`author_name` text NOT NULL,
	`author_batch` integer,
	`year` integer NOT NULL,
	`type` text DEFAULT 'skripsi' NOT NULL,
	`language` text DEFAULT 'id' NOT NULL,
	`repository_url` text,
	`contact_channel` text,
	`contact_value` text,
	`abstract_public` integer DEFAULT false NOT NULL,
	`contact_public` integer DEFAULT false NOT NULL,
	`consent_at` integer,
	`consent_source` text,
	`status` text DEFAULT 'draft' NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`deleted_at` integer,
	CONSTRAINT "theses_title_not_empty" CHECK(length(trim("theses"."title")) > 0),
	CONSTRAINT "theses_author_name_not_empty" CHECK(length(trim("theses"."author_name")) > 0),
	CONSTRAINT "theses_year_range" CHECK("theses"."year" between 1945 and 2100),
	CONSTRAINT "theses_author_batch_range" CHECK("theses"."author_batch" is null or "theses"."author_batch" between 1945 and 2100),
	CONSTRAINT "theses_type_valid" CHECK("theses"."type" in ('skripsi', 'product-innovation', 'collaborative-project', 'industry-project', 'scientific-publication')),
	CONSTRAINT "theses_language_valid" CHECK("theses"."language" in ('id', 'en')),
	CONSTRAINT "theses_status_valid" CHECK("theses"."status" in ('draft', 'published', 'hidden')),
	CONSTRAINT "theses_contact_channel_valid" CHECK("theses"."contact_channel" is null or "theses"."contact_channel" in ('email', 'url')),
	CONSTRAINT "theses_abstract_public_content" CHECK("theses"."abstract_public" = 0 or (length(trim(coalesce("theses"."abstract", ''))) > 0 or length(trim(coalesce("theses"."abstract_en", ''))) > 0)),
	CONSTRAINT "theses_contact_public_content" CHECK("theses"."contact_public" = 0 or ("theses"."contact_channel" is not null and "theses"."contact_value" is not null and length(trim("theses"."contact_value")) > 0)),
	CONSTRAINT "theses_consent_required" CHECK(("theses"."abstract_public" = 0 and "theses"."contact_public" = 0) or "theses"."consent_at" is not null),
	CONSTRAINT "theses_published_consent" CHECK("theses"."status" != 'published' or ("theses"."consent_at" is not null and "theses"."consent_source" is not null))
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `theses_status_deleted_year_idx` ON `theses` (`status`,`deleted_at`,`year`);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `thesis_keywords` (
	`thesis_id` text NOT NULL,
	`keyword` text NOT NULL,
	PRIMARY KEY(`thesis_id`, `keyword`),
	FOREIGN KEY (`thesis_id`) REFERENCES `theses`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "thesis_keywords_not_empty" CHECK(length(trim("thesis_keywords"."keyword")) > 0)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `thesis_keywords_keyword_idx` ON `thesis_keywords` (`keyword`);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `thesis_supervisors` (
	`thesis_id` text NOT NULL,
	`position` integer NOT NULL,
	`lecturer_id` text,
	`name` text NOT NULL,
	`role` text,
	PRIMARY KEY(`thesis_id`, `position`),
	FOREIGN KEY (`thesis_id`) REFERENCES `theses`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`lecturer_id`) REFERENCES `lecturers`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "thesis_supervisors_position_valid" CHECK("thesis_supervisors"."position" >= 0),
	CONSTRAINT "thesis_supervisors_name_not_empty" CHECK(length(trim("thesis_supervisors"."name")) > 0),
	CONSTRAINT "thesis_supervisors_role_valid" CHECK("thesis_supervisors"."role" is null or "thesis_supervisors"."role" in ('main', 'co'))
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `thesis_supervisors_lecturer_idx` ON `thesis_supervisors` (`lecturer_id`);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `thesis_field_links` (
	`thesis_id` text NOT NULL,
	`field_id` text NOT NULL,
	PRIMARY KEY(`thesis_id`, `field_id`),
	FOREIGN KEY (`thesis_id`) REFERENCES `theses`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`field_id`) REFERENCES `thesis_fields`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `thesis_field_links_field_idx` ON `thesis_field_links` (`field_id`);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `thesis_fields` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`lab` text NOT NULL,
	`position` integer NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	CONSTRAINT "thesis_fields_name_not_empty" CHECK(length(trim("thesis_fields"."name")) > 0),
	CONSTRAINT "thesis_fields_lab_not_empty" CHECK(length(trim("thesis_fields"."lab")) > 0),
	CONSTRAINT "thesis_fields_position_valid" CHECK("thesis_fields"."position" >= 0)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `thesis_fields_lab_position_idx` ON `thesis_fields` (`lab`,`position`);