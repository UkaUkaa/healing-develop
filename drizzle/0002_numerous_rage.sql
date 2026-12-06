CREATE TABLE `form_events` (
	`id` int AUTO_INCREMENT NOT NULL,
	`created_at` datetime NOT NULL,
	`ok` boolean NOT NULL,
	`detail` varchar(255) NOT NULL DEFAULT '',
	CONSTRAINT `form_events_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `settings` (
	`key` varchar(64) NOT NULL,
	`value` json NOT NULL,
	`updated_at` datetime NOT NULL,
	`updated_by` int,
	CONSTRAINT `settings_key` PRIMARY KEY(`key`)
);
--> statement-breakpoint
ALTER TABLE `settings` ADD CONSTRAINT `settings_updated_by_users_id_fk` FOREIGN KEY (`updated_by`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `form_events_created` ON `form_events` (`created_at`);