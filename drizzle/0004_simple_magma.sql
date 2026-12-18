CREATE TABLE `login_fails` (
	`key` varchar(64) NOT NULL,
	`count` int NOT NULL,
	`until` datetime,
	`last_at` datetime NOT NULL,
	CONSTRAINT `login_fails_key` PRIMARY KEY(`key`)
);
