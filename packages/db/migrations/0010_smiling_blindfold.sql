CREATE TABLE `server_incidents` (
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
