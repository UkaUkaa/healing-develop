CREATE TABLE `audit_log` (
	`id` int AUTO_INCREMENT NOT NULL,
	`created_at` datetime NOT NULL,
	`user_id` int,
	`user_name` varchar(120) NOT NULL DEFAULT '',
	`action` varchar(24) NOT NULL,
	`section` varchar(24) NOT NULL,
	`target` varchar(255) NOT NULL DEFAULT '',
	`target_id` int,
	`note` varchar(255) NOT NULL DEFAULT '',
	`changes` json NOT NULL,
	`ip` varchar(45) NOT NULL DEFAULT '',
	CONSTRAINT `audit_log_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `audit_log` ADD CONSTRAINT `audit_log_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `audit_log_created` ON `audit_log` (`created_at`);--> statement-breakpoint
CREATE INDEX `audit_log_user` ON `audit_log` (`user_id`);