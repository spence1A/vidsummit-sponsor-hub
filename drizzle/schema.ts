import {
  boolean,
  int,
  json,
  mediumtext,
  mysqlEnum,
  mysqlTable,
  text,
  timestamp,
  varchar,
  float,
} from "drizzle-orm/mysql-core";

// ─── Users ────────────────────────────────────────────────────────────────────
export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  passwordHash: varchar("passwordHash", { length: 255 }), // for sponsor email+password login
  // admin = full access | staff = view-only admin | user = sponsor manager
  role: mysqlEnum("role", ["user", "admin", "staff"]).default("user").notNull(),
  sponsorCompanyId: int("sponsorCompanyId"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

// ─── Event Settings (single-row config) ──────────────────────────────────────
export const eventSettings = mysqlTable("event_settings", {
  id: int("id").autoincrement().primaryKey(),
  eventName: varchar("eventName", { length: 255 }).notNull().default("VidSummit 2026"),
  publicStartDate: varchar("publicStartDate", { length: 32 }).notNull().default("2026-09-29"),
  publicEndDate: varchar("publicEndDate", { length: 32 }).notNull().default("2026-10-01"),
  venueName: text("venueName"),
  venueAddress: text("venueAddress"),
  // JSON: { noFreightElevator: bool, elevatorDoorW: string, elevatorDoorH: string, elevatorCarW: string, elevatorCarD: string, elevatorCarH: string }
  venueConstraints: json("venueConstraints"),
  // JSON: [{ floor: number, name: string, description: string }]
  floors: json("floors"),
  supportContactPrimary: varchar("supportContactPrimary", { length: 320 }),
  supportContactSecondary: varchar("supportContactSecondary", { length: 320 }),
  // Default lock reason message template
  defaultLockReason: text("defaultLockReason"),
  // Default error fallback message template
  defaultLockFallback: text("defaultLockFallback"),
  // JSON: [{ title: string, description?: string, dueDaysBeforeEvent?: number }]
  standardBoothTasks: json("standardBoothTasks").$type<{ title: string; description?: string; dueDaysBeforeEvent?: number }[]>().default([]),
  // JSON: [{ id: string, label: string, category: string, itemCategory: string, notes?: string, hasQty?: boolean, defaultQty?: number, customSeconds?: boolean, adDurationSeconds?: number, discountPercent?: number }]
  catalogItems: json("catalogItems").$type<{ id: string; label: string; category: string; itemCategory: string; notes?: string; hasQty?: boolean; defaultQty?: number; customSeconds?: boolean; adDurationSeconds?: number; discountPercent?: number }[]>().default([]),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type EventSettings = typeof eventSettings.$inferSelect;

// ─── Event Anchors (named reference dates for deadline offsets) ───────────────
export const eventAnchors = mysqlTable("event_anchors", {
  id: int("id").autoincrement().primaryKey(),
  eventSettingsId: int("eventSettingsId").notNull(),
  name: varchar("name", { length: 128 }).notNull(), // e.g. "Load-In Day 1"
  calendarDate: varchar("calendarDate", { length: 32 }).notNull(), // ISO date string "2026-09-28"
  description: text("description"),
  sortOrder: int("sortOrder").default(0).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type EventAnchor = typeof eventAnchors.$inferSelect;

// ─── Pipeline Stages ──────────────────────────────────────────────────────────
export const pipelineStages = mysqlTable("pipeline_stages", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 128 }).notNull(),
  color: varchar("color", { length: 32 }).default("#6366f1").notNull(),
  sortOrder: int("sortOrder").default(0).notNull(),
  isTerminal: boolean("isTerminal").default(false).notNull(), // e.g. "Paid" = terminal
  unlockItems: json("unlockItems").$type<string[]>().default([]), // items/deliverables that unlock at this stage
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type PipelineStage = typeof pipelineStages.$inferSelect;

// ─── Sponsor Companies ────────────────────────────────────────────────────────
export const sponsorCompanies = mysqlTable("sponsor_companies", {
  id: int("id").autoincrement().primaryKey(),
  legalName: varchar("legalName", { length: 255 }).notNull(),
  displayName: varchar("displayName", { length: 255 }),
  website: text("website"),
  // JSON: { name, email, phone }
  primaryContact: json("primaryContact"),
  billingContact: json("billingContact"),
  marketingContact: json("marketingContact"),
  shippingContact: json("shippingContact"),
  // JSON array: [{ type: string, name, title, email, phone }] — stores all contact types including custom
  contactsJson: json("contactsJson"),
  socialHandles: json("socialHandles"),
  companyDescription: text("companyDescription"),
  // JSON: [{ name, email, title }]
  boothStaff: json("boothStaff"),
  currentStageId: int("currentStageId"),
  // Assigned floor and booth number
  assignedFloor: int("assignedFloor"),
  assignedBoothNumber: varchar("assignedBoothNumber", { length: 32 }),
  // Contract total value
  contractAmount: float("contractAmount"),
  onboardingCompleted: boolean("onboardingCompleted").default(false).notNull(),
  isActive: boolean("isActive").default(true).notNull(),
  // Lock sponsor from filling in details until first payment is received
  paymentLocked: boolean("paymentLocked").default(false).notNull(),
  // Year-over-year: link to previous year's company record
  previousYearCompanyId: int("previousYearCompanyId"),
  notes: text("notes"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type SponsorCompany = typeof sponsorCompanies.$inferSelect;
export type InsertSponsorCompany = typeof sponsorCompanies.$inferInsert;

// ─── Sponsor Stage History ────────────────────────────────────────────────────
export const sponsorStageHistory = mysqlTable("sponsor_stage_history", {
  id: int("id").autoincrement().primaryKey(),
  sponsorCompanyId: int("sponsorCompanyId").notNull(),
  fromStageId: int("fromStageId"),
  toStageId: int("toStageId").notNull(),
  changedByUserId: int("changedByUserId"),
  note: text("note"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

// ─── Package Presets ──────────────────────────────────────────────────────────
export const packagePresets = mysqlTable("package_presets", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  // A=Headline, B=Premium Hospitality, C=Speaking, D=Activation, E=Advertising, F=Swag, G=Passes
  category: mysqlEnum("category", ["A", "B", "C", "D", "E", "F", "G", "custom"]).notNull(),
  description: text("description"),
  isWhiteGlove: boolean("isWhiteGlove").default(false).notNull(),
  isActive: boolean("isActive").default(true).notNull(),
  sortOrder: int("sortOrder").default(0).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type PackagePreset = typeof packagePresets.$inferSelect;

// ─── Preset Deliverable Templates ─────────────────────────────────────────────
// Each row = one deliverable template belonging to a preset
export const presetDeliverableTemplates = mysqlTable("preset_deliverable_templates", {
  id: int("id").autoincrement().primaryKey(),
  presetId: int("presetId").notNull(),
  name: varchar("name", { length: 255 }).notNull(),
  // file_upload | text | link | list | external_form | acknowledgment | pass_list
  inputType: mysqlEnum("inputType", [
    "file_upload",
    "text",
    "link",
    "list",
    "external_form",
    "acknowledgment",
    "pass_list",
  ]).notNull(),
  // JSON: type-specific config (accept, maxSizeMb, validationRules, columns, etc.)
  config: json("config"),
  // Offset in days from an anchor (negative = before anchor)
  deadlineAnchorName: varchar("deadlineAnchorName", { length: 128 }),
  deadlineOffsetDays: int("deadlineOffsetDays"),
  // JSON: [{ stageId: number, stageName: string }] — stages that must be complete to unlock
  lockConditions: json("lockConditions"),
  lockReasonMessage: text("lockReasonMessage"),
  lockFallbackMessage: text("lockFallbackMessage"),
  // JSON: [{ label: string, required: boolean }]
  subTasks: json("subTasks"),
  sortOrder: int("sortOrder").default(0).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type PresetDeliverableTemplate = typeof presetDeliverableTemplates.$inferSelect;

// ─── Sponsor Contract Line Items ───────────────────────────────────────────────
// Structured items that make up a sponsor's contract (drives auto-attached deliverables)
export const contractLineItems = mysqlTable("contract_line_items", {
  id: int("id").autoincrement().primaryKey(),
  sponsorCompanyId: int("sponsorCompanyId").notNull(),
  presetId: int("presetId"), // null = custom component
  // Category drives UI rendering and sponsor fill-in fields
  itemCategory: mysqlEnum("itemCategory", [
    "ga_tickets",        // General Admission passes (qty)
    "vip_tickets",       // VIP passes (qty)
    "vip_upgrade",       // VIP upgrade add-ons (qty)
    "virtual_passes",    // Virtual / Replay passes (qty)
    "staff_badge",       // Staff / crew badges (qty)
    "booth_space",       // Booth (floor + booth number + size)
    "workshop",          // Workshop session (sponsor fills topic/bio/headshot)
    "fireside_chat",     // Fireside chat (sponsor fills topic/bio/headshot)
    "panel_session",     // Panel session (sponsor fills topic/bio/headshot)
    "main_stage",        // Main stage presentation (sponsor fills topic/bio/headshot)
    "keynote_stage",     // 1st Floor Keynote Stage presentation
    "ad_slot",           // Video ad (duration in seconds, sponsor uploads file)
    "swag_bag",          // Swag bag item inclusion
    "ticket_discount",   // % discount on additional tickets
    "app_listing",       // App / website sponsor listing
    "signage",           // Physical signage / branding
    "vip_party",         // VIP party co-sponsor or activation
    "special_activation",// Custom activation (e.g. wristband, meetup)
    "payment",           // Payment milestone (50% deposit, etc.)
    "custom",            // Freeform custom item
  ]).default("custom").notNull(),
  label: varchar("label", { length: 255 }).notNull(),
  description: text("description"),
  quantity: int("quantity").default(1).notNull(),
  // Booth-specific fields
  boothId: int("boothId"),           // FK → venue_booths.id
  boothSize: varchar("boothSize", { length: 32 }),  // e.g. "10x10", "10x20", "8x6"
  // Ad-specific fields
  adDurationSeconds: int("adDurationSeconds"),  // e.g. 10, 15, 20
  // Discount-specific
  discountPercent: int("discountPercent"),  // e.g. 25 for 25%
  // Sponsor-filled details (JSON: varies by category)
  sponsorDetails: json("sponsorDetails"),
  // Admin notes
  notes: text("notes"),
  unitPrice: float("unitPrice"),
  totalPrice: float("totalPrice"),
  sortOrder: int("sortOrder").default(0).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type ContractLineItem = typeof contractLineItems.$inferSelect;

// ─── Sponsor Payments ───────────────────────────────────────────────────────
export const sponsorPayments = mysqlTable("sponsor_payments", {
  id: int("id").autoincrement().primaryKey(),
  sponsorCompanyId: int("sponsorCompanyId").notNull(),
  label: varchar("label", { length: 255 }).notNull(), // e.g. "First 50% Payment"
  amount: float("amount"),
  dueDate: timestamp("dueDate"),
  paidDate: timestamp("paidDate"),
  isPaid: boolean("isPaid").default(false).notNull(),
  receivedAt: timestamp("receivedAt"),
  notes: text("notes"),
  sortOrder: int("sortOrder").default(0).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type SponsorPayment = typeof sponsorPayments.$inferSelect;
export type InsertSponsorPayment = typeof sponsorPayments.$inferInsert;

// ─── Deliverables ─────────────────────────────────────────────────────────────
// Per-sponsor deliverable instances (spawned from presets or created ad-hoc)
export const deliverables = mysqlTable("deliverables", {
  id: int("id").autoincrement().primaryKey(),
  sponsorCompanyId: int("sponsorCompanyId").notNull(),
  // Source template (null = custom/ad-hoc)
  presetDeliverableTemplateId: int("presetDeliverableTemplateId"),
  contractLineItemId: int("contractLineItemId"),
  name: varchar("name", { length: 255 }).notNull(),
  inputType: mysqlEnum("inputType", [
    "file_upload",
    "text",
    "link",
    "list",
    "external_form",
    "acknowledgment",
    "pass_list",
  ]).notNull(),
  // JSON: type-specific config (overrides template config per sponsor)
  config: json("config"),
  deadlineAnchorName: varchar("deadlineAnchorName", { length: 128 }),
  deadlineOffsetDays: int("deadlineOffsetDays"),
  // JSON: [{ stageId: number }]
  lockConditions: json("lockConditions"),
  lockReasonMessage: text("lockReasonMessage"),
  lockFallbackMessage: text("lockFallbackMessage"),
  // not_started | submitted | approved | needs_revision
  status: mysqlEnum("status", [
    "not_started",
    "submitted",
    "approved",
    "needs_revision",
  ]).default("not_started").notNull(),
  // JSON: [{ label: string, completed: boolean }]
  subTasks: json("subTasks"),
  // Human-readable specifications shown to the sponsor (e.g. "3840x2160 / MP4 or MOV")
  specifications: text("specifications"),
  sortOrder: int("sortOrder").default(0).notNull(),
  isLocked: boolean("isLocked").default(false).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Deliverable = typeof deliverables.$inferSelect;
export type InsertDeliverable = typeof deliverables.$inferInsert;

// ─── Pass List Entries ────────────────────────────────────────────────────────
// Attendee passes allocated to a sponsor (General Attendee, VIP, etc.)
export const passListEntries = mysqlTable("pass_list_entries", {
  id: int("id").autoincrement().primaryKey(),
  sponsorCompanyId: int("sponsorCompanyId").notNull(),
  passType: varchar("passType", { length: 128 }).notNull(), // e.g. "General Attendee Pass", "VIP Party Ticket"
  firstName: varchar("firstName", { length: 128 }),
  lastName: varchar("lastName", { length: 128 }),
  badgeName: varchar("badgeName", { length: 128 }),
  email: varchar("email", { length: 320 }),
  tshirtSize: varchar("tshirtSize", { length: 32 }),
  sortOrder: int("sortOrder").default(0).notNull(),
  submittedAt: timestamp("submittedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type PassListEntry = typeof passListEntries.$inferSelect;
export type InsertPassListEntry = typeof passListEntries.$inferInsert;

// ─── Deliverable Submissions ───────────────────────────────────────────────────
export const deliverableSubmissions = mysqlTable("deliverable_submissions", {
  id: int("id").autoincrement().primaryKey(),
  deliverableId: int("deliverableId").notNull(),
  submittedByUserId: int("submittedByUserId").notNull(),
  // JSON: varies by inputType — { fileKey, fileName, mimeType, sizeBytes, ppi, aspectRatio, durationSeconds, namingValid } | { text } | { url } | { rows: [] }
  submissionData: json("submissionData"),
  // Validation results
  validationPassed: boolean("validationPassed"),
  // JSON: [{ rule: string, passed: boolean, message: string }]
  validationDetails: json("validationDetails"),
  // not_started | submitted | approved | needs_revision
  reviewStatus: mysqlEnum("reviewStatus", [
    "submitted",
    "approved",
    "needs_revision",
  ]).default("submitted").notNull(),
  reviewedByUserId: int("reviewedByUserId"),
  reviewedAt: timestamp("reviewedAt"),
  reviewComment: text("reviewComment"),
  isLatest: boolean("isLatest").default(true).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type DeliverableSubmission = typeof deliverableSubmissions.$inferSelect;

// ─── Deliverable Comments ─────────────────────────────────────────────────────
export const deliverableComments = mysqlTable("deliverable_comments", {
  id: int("id").autoincrement().primaryKey(),
  deliverableId: int("deliverableId").notNull(),
  authorUserId: int("authorUserId").notNull(),
  body: text("body").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

// ─── Venue Floors ─────────────────────────────────────────────────────────────
export const venueFloors = mysqlTable("venue_floors", {
  id: int("id").autoincrement().primaryKey(),
  floorNumber: int("floorNumber").notNull(),
  name: varchar("name", { length: 128 }).notNull(),
  description: text("description"),
  imageKey: text("imageKey"), // S3 key for floor plan image
  imageUrl: mediumtext("imageUrl"),
  // Natural dimensions of the uploaded image (for coordinate mapping)
  imageWidth: int("imageWidth"),
  imageHeight: int("imageHeight"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type VenueFloor = typeof venueFloors.$inferSelect;

// ─── Venue Booths ─────────────────────────────────────────────────────────────
export const venueBooths = mysqlTable("venue_booths", {
  id: int("id").autoincrement().primaryKey(),
  venueFloorId: int("venueFloorId").notNull(),
  boothNumber: varchar("boothNumber", { length: 32 }).notNull(), // e.g. "4-15"
  sponsorCompanyId: int("sponsorCompanyId"),
  // JSON: { type: "rect"|"polygon", x?: number, y?: number, width?: number, height?: number, points?: [number,number][] }
  coordinates: json("coordinates"),
  label: varchar("label", { length: 128 }),
  // pending | confirmed — admin-controlled status visible on map
  status: mysqlEnum("status", ["pending", "confirmed"]).default("confirmed").notNull(),
  // Admin-only notes about who this booth is intended for, negotiations, etc.
  adminNotes: text("adminNotes"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type VenueBooth = typeof venueBooths.$inferSelect;
// ─── Booth Tasks ──────────────────────────────────────────────────────────────
export const boothTasks = mysqlTable("booth_tasks", {
  id: int("id").autoincrement().primaryKey(),
  boothId: int("boothId").notNull(),
  sponsorCompanyId: int("sponsorCompanyId").notNull(),
  title: varchar("title", { length: 255 }).notNull(),
  description: text("description"),
  dueDate: timestamp("dueDate"),
  completedAt: timestamp("completedAt"),
  sortOrder: int("sortOrder").default(0).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type BoothTask = typeof boothTasks.$inferSelect;

// ─── Activity Log ─────────────────────────────────────────────────────────────
export const activityLog = mysqlTable("activity_log", {
  id: int("id").autoincrement().primaryKey(),
  actorUserId: int("actorUserId"),
  actorName: varchar("actorName", { length: 255 }),
  action: varchar("action", { length: 128 }).notNull(), // e.g. "deliverable.approved"
  entityType: varchar("entityType", { length: 64 }).notNull(),
  entityId: int("entityId"),
  entityLabel: varchar("entityLabel", { length: 255 }),
  // JSON: { before: any, after: any }
  diff: json("diff"),
  sponsorCompanyId: int("sponsorCompanyId"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type ActivityLogEntry = typeof activityLog.$inferSelect;

// ─── Notification Queue ────────────────────────────────────────────────────────
export const notificationQueue = mysqlTable("notification_queue", {
  id: int("id").autoincrement().primaryKey(),
  type: varchar("type", { length: 64 }).notNull(), // reminder | overdue | digest | approval
  recipientUserId: int("recipientUserId"),
  recipientEmail: varchar("recipientEmail", { length: 320 }),
  subject: text("subject"),
  body: text("body"),
  // JSON: arbitrary payload
  payload: json("payload"),
  scheduledAt: timestamp("scheduledAt").notNull(),
  sentAt: timestamp("sentAt"),
  status: mysqlEnum("status", ["pending", "sent", "failed"]).default("pending").notNull(),
  deliverableId: int("deliverableId"),
  sponsorCompanyId: int("sponsorCompanyId"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

// ─── Notification Settings ────────────────────────────────────────────────────
export const notificationSettings = mysqlTable("notification_settings", {
  id: int("id").autoincrement().primaryKey(),
  // JSON: { reminderDaysBefore: number[], overdueEnabled: boolean, weeklyDigestEnabled: boolean }
  config: json("config"),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

// ─── Resources ────────────────────────────────────────────────────────────────
export const resources = mysqlTable("resources", {
  id: int("id").autoincrement().primaryKey(),
  title: varchar("title", { length: 255 }).notNull(),
  description: text("description"),
  // pdf | link | image | document
  type: varchar("type", { length: 32 }).notNull(),
  fileKey: text("fileKey"),
  url: text("url"),
  sortOrder: int("sortOrder").default(0).notNull(),
  isActive: boolean("isActive").default(true).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
