CREATE TABLE `activity_log` (
	`id` int AUTO_INCREMENT NOT NULL,
	`actorUserId` int,
	`actorName` varchar(255),
	`action` varchar(128) NOT NULL,
	`entityType` varchar(64) NOT NULL,
	`entityId` int,
	`entityLabel` varchar(255),
	`diff` json,
	`sponsorCompanyId` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `activity_log_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `contract_line_items` (
	`id` int AUTO_INCREMENT NOT NULL,
	`sponsorCompanyId` int NOT NULL,
	`presetId` int,
	`label` varchar(255) NOT NULL,
	`description` text,
	`quantity` int NOT NULL DEFAULT 1,
	`unitPrice` float,
	`totalPrice` float,
	`sortOrder` int NOT NULL DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `contract_line_items_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `deliverable_comments` (
	`id` int AUTO_INCREMENT NOT NULL,
	`deliverableId` int NOT NULL,
	`authorUserId` int NOT NULL,
	`body` text NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `deliverable_comments_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `deliverable_submissions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`deliverableId` int NOT NULL,
	`submittedByUserId` int NOT NULL,
	`submissionData` json,
	`validationPassed` boolean,
	`validationDetails` json,
	`reviewStatus` enum('submitted','approved','needs_revision') NOT NULL DEFAULT 'submitted',
	`reviewedByUserId` int,
	`reviewedAt` timestamp,
	`reviewComment` text,
	`isLatest` boolean NOT NULL DEFAULT true,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `deliverable_submissions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `deliverables` (
	`id` int AUTO_INCREMENT NOT NULL,
	`sponsorCompanyId` int NOT NULL,
	`presetDeliverableTemplateId` int,
	`contractLineItemId` int,
	`name` varchar(255) NOT NULL,
	`inputType` enum('file_upload','text','link','list','external_form','acknowledgment','pass_list') NOT NULL,
	`config` json,
	`deadlineAnchorName` varchar(128),
	`deadlineOffsetDays` int,
	`lockConditions` json,
	`lockReasonMessage` text,
	`lockFallbackMessage` text,
	`status` enum('not_started','submitted','approved','needs_revision') NOT NULL DEFAULT 'not_started',
	`subTasks` json,
	`sortOrder` int NOT NULL DEFAULT 0,
	`isLocked` boolean NOT NULL DEFAULT false,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `deliverables_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `event_anchors` (
	`id` int AUTO_INCREMENT NOT NULL,
	`eventSettingsId` int NOT NULL,
	`name` varchar(128) NOT NULL,
	`calendarDate` varchar(32) NOT NULL,
	`description` text,
	`sortOrder` int NOT NULL DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `event_anchors_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `event_settings` (
	`id` int AUTO_INCREMENT NOT NULL,
	`eventName` varchar(255) NOT NULL DEFAULT 'VidSummit 2026',
	`publicStartDate` varchar(32) NOT NULL DEFAULT '2026-09-29',
	`publicEndDate` varchar(32) NOT NULL DEFAULT '2026-10-01',
	`venueName` text,
	`venueAddress` text,
	`venueConstraints` json,
	`floors` json,
	`supportContactPrimary` varchar(320),
	`supportContactSecondary` varchar(320),
	`defaultLockReason` text,
	`defaultLockFallback` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `event_settings_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `notification_queue` (
	`id` int AUTO_INCREMENT NOT NULL,
	`type` varchar(64) NOT NULL,
	`recipientUserId` int,
	`recipientEmail` varchar(320),
	`subject` text,
	`body` text,
	`payload` json,
	`scheduledAt` timestamp NOT NULL,
	`sentAt` timestamp,
	`status` enum('pending','sent','failed') NOT NULL DEFAULT 'pending',
	`deliverableId` int,
	`sponsorCompanyId` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `notification_queue_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `notification_settings` (
	`id` int AUTO_INCREMENT NOT NULL,
	`config` json,
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `notification_settings_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `package_presets` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(255) NOT NULL,
	`category` enum('A','B','C','D','E','F','G','custom') NOT NULL,
	`description` text,
	`isWhiteGlove` boolean NOT NULL DEFAULT false,
	`isActive` boolean NOT NULL DEFAULT true,
	`sortOrder` int NOT NULL DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `package_presets_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `pipeline_stages` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(128) NOT NULL,
	`color` varchar(32) NOT NULL DEFAULT '#6366f1',
	`sortOrder` int NOT NULL DEFAULT 0,
	`isTerminal` boolean NOT NULL DEFAULT false,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `pipeline_stages_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `preset_deliverable_templates` (
	`id` int AUTO_INCREMENT NOT NULL,
	`presetId` int NOT NULL,
	`name` varchar(255) NOT NULL,
	`inputType` enum('file_upload','text','link','list','external_form','acknowledgment','pass_list') NOT NULL,
	`config` json,
	`deadlineAnchorName` varchar(128),
	`deadlineOffsetDays` int,
	`lockConditions` json,
	`lockReasonMessage` text,
	`lockFallbackMessage` text,
	`subTasks` json,
	`sortOrder` int NOT NULL DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `preset_deliverable_templates_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `resources` (
	`id` int AUTO_INCREMENT NOT NULL,
	`title` varchar(255) NOT NULL,
	`description` text,
	`type` varchar(32) NOT NULL,
	`fileKey` text,
	`url` text,
	`sortOrder` int NOT NULL DEFAULT 0,
	`isActive` boolean NOT NULL DEFAULT true,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `resources_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `sponsor_companies` (
	`id` int AUTO_INCREMENT NOT NULL,
	`legalName` varchar(255) NOT NULL,
	`displayName` varchar(255),
	`website` text,
	`primaryContact` json,
	`billingContact` json,
	`marketingContact` json,
	`shippingContact` json,
	`socialHandles` json,
	`companyDescription` text,
	`boothStaff` json,
	`currentStageId` int,
	`assignedFloor` int,
	`assignedBoothNumber` varchar(32),
	`contractAmount` float,
	`onboardingCompleted` boolean NOT NULL DEFAULT false,
	`isActive` boolean NOT NULL DEFAULT true,
	`previousYearCompanyId` int,
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `sponsor_companies_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `sponsor_stage_history` (
	`id` int AUTO_INCREMENT NOT NULL,
	`sponsorCompanyId` int NOT NULL,
	`fromStageId` int,
	`toStageId` int NOT NULL,
	`changedByUserId` int,
	`note` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `sponsor_stage_history_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `venue_booths` (
	`id` int AUTO_INCREMENT NOT NULL,
	`venueFloorId` int NOT NULL,
	`boothNumber` varchar(32) NOT NULL,
	`sponsorCompanyId` int,
	`coordinates` json,
	`label` varchar(128),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `venue_booths_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `venue_floors` (
	`id` int AUTO_INCREMENT NOT NULL,
	`floorNumber` int NOT NULL,
	`name` varchar(128) NOT NULL,
	`description` text,
	`imageKey` text,
	`imageUrl` text,
	`imageWidth` int,
	`imageHeight` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `venue_floors_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `users` MODIFY COLUMN `role` enum('user','admin','staff') NOT NULL DEFAULT 'user';--> statement-breakpoint
ALTER TABLE `users` ADD `sponsorCompanyId` int;