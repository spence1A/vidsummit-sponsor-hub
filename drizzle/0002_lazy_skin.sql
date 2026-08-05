CREATE TABLE `pass_list_entries` (
	`id` int AUTO_INCREMENT NOT NULL,
	`sponsorCompanyId` int NOT NULL,
	`passType` varchar(128) NOT NULL,
	`firstName` varchar(128),
	`lastName` varchar(128),
	`badgeName` varchar(128),
	`email` varchar(320),
	`tshirtSize` varchar(32),
	`sortOrder` int NOT NULL DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `pass_list_entries_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `deliverables` ADD `specifications` text;