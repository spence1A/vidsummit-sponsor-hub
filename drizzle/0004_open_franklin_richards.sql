ALTER TABLE `contract_line_items` ADD `itemCategory` enum('ga_tickets','vip_tickets','vip_upgrade','virtual_passes','booth_space','workshop','fireside_chat','panel_session','main_stage','ad_slot','swag_bag','ticket_discount','app_listing','signage','vip_party','special_activation','payment','custom') DEFAULT 'custom' NOT NULL;--> statement-breakpoint
ALTER TABLE `contract_line_items` ADD `boothId` int;--> statement-breakpoint
ALTER TABLE `contract_line_items` ADD `boothSize` varchar(32);--> statement-breakpoint
ALTER TABLE `contract_line_items` ADD `adDurationSeconds` int;--> statement-breakpoint
ALTER TABLE `contract_line_items` ADD `discountPercent` int;--> statement-breakpoint
ALTER TABLE `contract_line_items` ADD `sponsorDetails` json;--> statement-breakpoint
ALTER TABLE `contract_line_items` ADD `notes` text;