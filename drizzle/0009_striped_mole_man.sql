CREATE TABLE `booth_tasks` (
	`id` int AUTO_INCREMENT NOT NULL,
	`boothId` int NOT NULL,
	`sponsorCompanyId` int NOT NULL,
	`title` varchar(255) NOT NULL,
	`description` text,
	`dueDate` timestamp,
	`completedAt` timestamp,
	`sortOrder` int NOT NULL DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `booth_tasks_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `venue_booths` ADD `status` enum('pending','confirmed') DEFAULT 'confirmed' NOT NULL;--> statement-breakpoint
ALTER TABLE `venue_booths` ADD `adminNotes` text;