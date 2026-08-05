CREATE TABLE `sponsor_payments` (
	`id` int AUTO_INCREMENT NOT NULL,
	`sponsorCompanyId` int NOT NULL,
	`label` varchar(255) NOT NULL,
	`amount` float,
	`dueDate` timestamp,
	`paidDate` timestamp,
	`isPaid` boolean NOT NULL DEFAULT false,
	`notes` text,
	`sortOrder` int NOT NULL DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `sponsor_payments_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `users` ADD `passwordHash` varchar(255);