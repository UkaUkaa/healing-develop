CREATE TABLE `entries` (
	`id` int AUTO_INCREMENT NOT NULL,
	`type` enum('doctor','service','news','promo','page') NOT NULL,
	`slug` varchar(160) NOT NULL,
	`title` varchar(255) NOT NULL,
	`status` enum('draft','published','hidden') NOT NULL DEFAULT 'draft',
	`publish_at` datetime,
	`expires_at` datetime,
	`data` json NOT NULL,
	`created_at` datetime NOT NULL,
	`updated_at` datetime NOT NULL,
	`updated_by` int,
	CONSTRAINT `entries_id` PRIMARY KEY(`id`),
	CONSTRAINT `entries_type_slug` UNIQUE(`type`,`slug`)
);
--> statement-breakpoint
CREATE TABLE `revisions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`entry_id` int NOT NULL,
	`user_id` int,
	`created_at` datetime NOT NULL,
	`note` varchar(255) NOT NULL DEFAULT '',
	`snapshot` json NOT NULL,
	CONSTRAINT `revisions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `service_doctors` (
	`service_id` int NOT NULL,
	`doctor_id` int NOT NULL,
	CONSTRAINT `service_doctors_service_id_doctor_id_pk` PRIMARY KEY(`service_id`,`doctor_id`)
);
--> statement-breakpoint
CREATE TABLE `sessions` (
	`id` varchar(64) NOT NULL,
	`user_id` int NOT NULL,
	`created_at` datetime NOT NULL,
	`expires_at` datetime NOT NULL,
	CONSTRAINT `sessions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `users` (
	`id` int AUTO_INCREMENT NOT NULL,
	`login` varchar(64) NOT NULL,
	`name` varchar(120) NOT NULL,
	`role` enum('admin','editor') NOT NULL DEFAULT 'editor',
	`password_hash` varchar(255) NOT NULL,
	`blocked` boolean NOT NULL DEFAULT false,
	`created_at` datetime NOT NULL,
	`last_login_at` datetime,
	CONSTRAINT `users_id` PRIMARY KEY(`id`),
	CONSTRAINT `users_login_unique` UNIQUE(`login`)
);
--> statement-breakpoint
ALTER TABLE `entries` ADD CONSTRAINT `entries_updated_by_users_id_fk` FOREIGN KEY (`updated_by`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `revisions` ADD CONSTRAINT `revisions_entry_id_entries_id_fk` FOREIGN KEY (`entry_id`) REFERENCES `entries`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `revisions` ADD CONSTRAINT `revisions_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `service_doctors` ADD CONSTRAINT `service_doctors_service_id_entries_id_fk` FOREIGN KEY (`service_id`) REFERENCES `entries`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `service_doctors` ADD CONSTRAINT `service_doctors_doctor_id_entries_id_fk` FOREIGN KEY (`doctor_id`) REFERENCES `entries`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `sessions` ADD CONSTRAINT `sessions_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `revisions_entry` ON `revisions` (`entry_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `sessions_user` ON `sessions` (`user_id`);