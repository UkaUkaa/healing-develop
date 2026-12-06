CREATE TABLE `redirects` (
	`id` int AUTO_INCREMENT NOT NULL,
	`from_path` varchar(255) NOT NULL,
	`to_path` varchar(255) NOT NULL,
	`created_at` datetime NOT NULL,
	`created_by` int,
	CONSTRAINT `redirects_id` PRIMARY KEY(`id`),
	CONSTRAINT `redirects_from_path_unique` UNIQUE(`from_path`)
);
--> statement-breakpoint
ALTER TABLE `redirects` ADD CONSTRAINT `redirects_created_by_users_id_fk` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;