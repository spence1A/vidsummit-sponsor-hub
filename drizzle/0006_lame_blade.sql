ALTER TABLE `sponsor_companies` ADD `contactsJson` json;--> statement-breakpoint
ALTER TABLE `sponsor_companies` ADD `paymentLocked` boolean DEFAULT false NOT NULL;