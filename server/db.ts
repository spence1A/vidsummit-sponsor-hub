import { and, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import {
  activityLog,
  contractLineItems,
  deliverableComments,
  deliverableSubmissions,
  deliverables,
  eventAnchors,
  eventSettings,
  notificationQueue,
  notificationSettings,
  packagePresets,
  passListEntries,
  pipelineStages,
  presetDeliverableTemplates,
  resources,
  sponsorCompanies,
  sponsorPayments,
  sponsorStageHistory,
  users,
  venueBooths,
  venueFloors,
  boothTasks,
  type InsertDeliverable,
  type InsertSponsorCompany,
  type InsertUser,
} from "../drizzle/schema";
import { ENV } from "./_core/env";

let _db: ReturnType<typeof drizzle> | null = null;

export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

// ─── Users ────────────────────────────────────────────────────────────────────

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) throw new Error("User openId is required for upsert");
  const db = await getDb();
  if (!db) return;

  const values: InsertUser = { openId: user.openId };
  const updateSet: Record<string, unknown> = {};

  const textFields = ["name", "email", "loginMethod"] as const;
  for (const f of textFields) {
    const v = user[f];
    if (v !== undefined) {
      values[f] = v ?? null;
      updateSet[f] = v ?? null;
    }
  }

  if (user.lastSignedIn !== undefined) {
    values.lastSignedIn = user.lastSignedIn;
    updateSet.lastSignedIn = user.lastSignedIn;
  }
  if (user.role !== undefined) {
    values.role = user.role;
    updateSet.role = user.role;
  } else if (user.openId === ENV.ownerOpenId) {
    values.role = "admin";
    updateSet.role = "admin";
  }

  if (!values.lastSignedIn) values.lastSignedIn = new Date();
  if (Object.keys(updateSet).length === 0) updateSet.lastSignedIn = new Date();

  await db.insert(users).values(values).onDuplicateKeyUpdate({ set: updateSet });
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);
  return result[0];
}

export async function getAllUsers() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(users).orderBy(users.createdAt);
}
export async function getUsersBySponsorCompany(sponsorCompanyId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(users).where(eq(users.sponsorCompanyId, sponsorCompanyId)).orderBy(users.createdAt);
}

export async function updateUserRole(userId: number, role: "admin" | "staff" | "user") {
  const db = await getDb();
  if (!db) return;
  await db.update(users).set({ role }).where(eq(users.id, userId));
}

export async function updateUserSponsorCompany(userId: number, sponsorCompanyId: number | null) {
  const db = await getDb();
  if (!db) return;
  await db.update(users).set({ sponsorCompanyId }).where(eq(users.id, userId));
}

export async function getUserByEmail(email: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(users).where(eq(users.email, email)).limit(1);
  return result[0];
}

export async function preRegisterUser(data: {
  name: string;
  email: string;
  role: "admin" | "staff" | "user";
  sponsorCompanyId?: number | null;
}): Promise<void> {
  const db = await getDb();
  if (!db) return;
  // Use a deterministic pending openId based on email
  const pendingOpenId = `pending:${data.email.toLowerCase().trim()}`;
  await db.insert(users).values({
    openId: pendingOpenId,
    name: data.name,
    email: data.email.toLowerCase().trim(),
    role: data.role,
    sponsorCompanyId: data.sponsorCompanyId ?? null,
    lastSignedIn: new Date(),
  }).onDuplicateKeyUpdate({
    set: {
      name: data.name,
      role: data.role,
      sponsorCompanyId: data.sponsorCompanyId ?? null,
    },
  });
}

export async function mergePreRegisteredUser(realOpenId: string, email: string): Promise<void> {
  const db = await getDb();
  if (!db) return;
  const pendingOpenId = `pending:${email.toLowerCase().trim()}`;
  const pending = await db.select().from(users).where(eq(users.openId, pendingOpenId)).limit(1);
  if (!pending[0]) return;
  // Update the real user record with the pre-registered role/sponsor
  await db.update(users).set({
    role: pending[0].role,
    sponsorCompanyId: pending[0].sponsorCompanyId,
  }).where(eq(users.openId, realOpenId));
  // Delete the pending record
  await db.delete(users).where(eq(users.openId, pendingOpenId));
}

// ─── Event Settings ───────────────────────────────────────────────────────────

export async function getEventSettings() {
  const db = await getDb();
  if (!db) return null;
  const rows = await db.select().from(eventSettings).limit(1);
  return rows[0] ?? null;
}

export async function upsertEventSettings(data: Partial<typeof eventSettings.$inferInsert>) {
  const db = await getDb();
  if (!db) return;
  const existing = await getEventSettings();
  if (existing) {
    await db.update(eventSettings).set(data).where(eq(eventSettings.id, existing.id));
  } else {
    await db.insert(eventSettings).values(data as typeof eventSettings.$inferInsert);
  }
}

// ─── Event Anchors ────────────────────────────────────────────────────────────

export async function getEventAnchors(eventSettingsId: number) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(eventAnchors)
    .where(eq(eventAnchors.eventSettingsId, eventSettingsId))
    .orderBy(eventAnchors.sortOrder);
}

export async function upsertEventAnchor(data: typeof eventAnchors.$inferInsert) {
  const db = await getDb();
  if (!db) return;
  if (data.id) {
    await db.update(eventAnchors).set(data).where(eq(eventAnchors.id, data.id));
  } else {
    await db.insert(eventAnchors).values(data);
  }
}

export async function deleteEventAnchor(id: number) {
  const db = await getDb();
  if (!db) return;
  await db.delete(eventAnchors).where(eq(eventAnchors.id, id));
}

// ─── Pipeline Stages ──────────────────────────────────────────────────────────

export async function getPipelineStages() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(pipelineStages).orderBy(pipelineStages.sortOrder);
}

export async function upsertPipelineStage(data: typeof pipelineStages.$inferInsert) {
  const db = await getDb();
  if (!db) return;
  if (data.id) {
    await db.update(pipelineStages).set(data).where(eq(pipelineStages.id, data.id));
  } else {
    await db.insert(pipelineStages).values(data);
  }
}

export async function deletePipelineStage(id: number) {
  const db = await getDb();
  if (!db) return;
  await db.delete(pipelineStages).where(eq(pipelineStages.id, id));
}

export async function reorderPipelineStages(orderedIds: number[]) {
  const db = await getDb();
  if (!db) return;
  for (let i = 0; i < orderedIds.length; i++) {
    await db
      .update(pipelineStages)
      .set({ sortOrder: i })
      .where(eq(pipelineStages.id, orderedIds[i]));
  }
}

// ─── Sponsor Companies ────────────────────────────────────────────────────────

export async function getSponsorCompanies(includeInactive = false) {
  const db = await getDb();
  if (!db) return [];
  const q = db.select().from(sponsorCompanies);
  if (!includeInactive) {
    return q.where(eq(sponsorCompanies.isActive, true)).orderBy(sponsorCompanies.legalName);
  }
  return q.orderBy(sponsorCompanies.legalName);
}

export async function getSponsorCompanyById(id: number) {
  const db = await getDb();
  if (!db) return null;
  const rows = await db.select().from(sponsorCompanies).where(eq(sponsorCompanies.id, id)).limit(1);
  return rows[0] ?? null;
}

export async function createSponsorCompany(data: InsertSponsorCompany) {
  const db = await getDb();
  if (!db) return null;
  const [result] = await db.insert(sponsorCompanies).values(data);
  return (result as any).insertId as number;
}

export async function updateSponsorCompany(id: number, data: Partial<InsertSponsorCompany>) {
  const db = await getDb();
  if (!db) return;
  await db.update(sponsorCompanies).set(data).where(eq(sponsorCompanies.id, id));
}

export async function setSponsorStage(
  sponsorId: number,
  toStageId: number,
  fromStageId: number | null,
  changedByUserId: number,
  note?: string
) {
  const db = await getDb();
  if (!db) return;
  await db.update(sponsorCompanies).set({ currentStageId: toStageId }).where(eq(sponsorCompanies.id, sponsorId));
  await db.insert(sponsorStageHistory).values({
    sponsorCompanyId: sponsorId,
    fromStageId: fromStageId ?? undefined,
    toStageId,
    changedByUserId,
    note,
  });
}

export async function getSponsorStageHistory(sponsorId: number) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(sponsorStageHistory)
    .where(eq(sponsorStageHistory.sponsorCompanyId, sponsorId))
    .orderBy(desc(sponsorStageHistory.createdAt));
}

// ─── Package Presets ──────────────────────────────────────────────────────────

export async function getPackagePresets() {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(packagePresets)
    .where(eq(packagePresets.isActive, true))
    .orderBy(packagePresets.sortOrder, packagePresets.name);
}

export async function getPackagePresetById(id: number) {
  const db = await getDb();
  if (!db) return null;
  const rows = await db.select().from(packagePresets).where(eq(packagePresets.id, id)).limit(1);
  return rows[0] ?? null;
}

export async function upsertPackagePreset(data: typeof packagePresets.$inferInsert) {
  const db = await getDb();
  if (!db) return null;
  if (data.id) {
    await db.update(packagePresets).set(data).where(eq(packagePresets.id, data.id));
    return data.id;
  } else {
    const [result] = await db.insert(packagePresets).values(data);
    return (result as any).insertId as number;
  }
}

export async function getPresetTemplates(presetId: number) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(presetDeliverableTemplates)
    .where(eq(presetDeliverableTemplates.presetId, presetId))
    .orderBy(presetDeliverableTemplates.sortOrder);
}

export async function upsertPresetTemplate(data: typeof presetDeliverableTemplates.$inferInsert) {
  const db = await getDb();
  if (!db) return null;
  if (data.id) {
    await db.update(presetDeliverableTemplates).set(data).where(eq(presetDeliverableTemplates.id, data.id));
    return data.id;
  } else {
    const [result] = await db.insert(presetDeliverableTemplates).values(data);
    return (result as any).insertId as number;
  }
}

export async function deletePresetTemplate(id: number) {
  const db = await getDb();
  if (!db) return;
  await db.delete(presetDeliverableTemplates).where(eq(presetDeliverableTemplates.id, id));
}

// ─── Contract Line Items ──────────────────────────────────────────────────────

export async function getContractLineItems(sponsorId: number) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(contractLineItems)
    .where(eq(contractLineItems.sponsorCompanyId, sponsorId))
    .orderBy(contractLineItems.sortOrder);
}

export async function upsertContractLineItem(data: typeof contractLineItems.$inferInsert) {
  const db = await getDb();
  if (!db) return null;
  if (data.id) {
    await db.update(contractLineItems).set(data).where(eq(contractLineItems.id, data.id));
    return data.id;
  } else {
    const [result] = await db.insert(contractLineItems).values(data);
    return (result as any).insertId as number;
  }
}

export async function deleteContractLineItem(id: number) {
  const db = await getDb();
  if (!db) return;
  await db.delete(contractLineItems).where(eq(contractLineItems.id, id));
}

export async function updateContractItemSponsorDetails(id: number, sponsorDetails: unknown) {
  const db = await getDb();
  if (!db) return;
  await db.update(contractLineItems)
    .set({ sponsorDetails: JSON.stringify(sponsorDetails) })
    .where(eq(contractLineItems.id, id));
}

// ─── Deliverables ─────────────────────────────────────────────────────────────

export async function getDeliverablesBySponsor(sponsorId: number) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(deliverables)
    .where(eq(deliverables.sponsorCompanyId, sponsorId))
    .orderBy(deliverables.sortOrder, deliverables.name);
}

export async function getAllDeliverables() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(deliverables).orderBy(deliverables.sponsorCompanyId, deliverables.sortOrder);
}

export async function getDeliverableById(id: number) {
  const db = await getDb();
  if (!db) return null;
  const rows = await db.select().from(deliverables).where(eq(deliverables.id, id)).limit(1);
  return rows[0] ?? null;
}

export async function createDeliverable(data: InsertDeliverable) {
  const db = await getDb();
  if (!db) return null;
  const [result] = await db.insert(deliverables).values(data);
  return (result as any).insertId as number;
}

export async function updateDeliverable(id: number, data: Partial<InsertDeliverable>) {
  const db = await getDb();
  if (!db) return;
  await db.update(deliverables).set(data).where(eq(deliverables.id, id));
}

export async function deleteDeliverable(id: number) {
  const db = await getDb();
  if (!db) return;
  await db.delete(deliverables).where(eq(deliverables.id, id));
}

/**
 * Evaluate and update the isLocked flag for a deliverable based on the
 * sponsor's current completed stages.
 */
export async function evaluateDeliverableLock(
  deliverableId: number,
  completedStageIds: number[]
): Promise<boolean> {
  const db = await getDb();
  if (!db) return false;
  const rows = await db.select().from(deliverables).where(eq(deliverables.id, deliverableId)).limit(1);
  const d = rows[0];
  if (!d) return false;

  const lockConditions = (d.lockConditions as { stageId: number }[] | null) ?? [];
  const isLocked =
    lockConditions.length > 0 &&
    lockConditions.some((c) => !completedStageIds.includes(c.stageId));

  await db.update(deliverables).set({ isLocked }).where(eq(deliverables.id, deliverableId));
  return isLocked;
}

// ─── Deliverable Submissions ───────────────────────────────────────────────────

export async function getLatestSubmission(deliverableId: number) {
  const db = await getDb();
  if (!db) return null;
  const rows = await db
    .select()
    .from(deliverableSubmissions)
    .where(and(eq(deliverableSubmissions.deliverableId, deliverableId), eq(deliverableSubmissions.isLatest, true)))
    .limit(1);
  return rows[0] ?? null;
}

export async function getSubmissionHistory(deliverableId: number) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(deliverableSubmissions)
    .where(eq(deliverableSubmissions.deliverableId, deliverableId))
    .orderBy(desc(deliverableSubmissions.createdAt));
}

export async function createSubmission(data: typeof deliverableSubmissions.$inferInsert) {
  const db = await getDb();
  if (!db) return null;
  // Mark all previous submissions as not latest
  await db
    .update(deliverableSubmissions)
    .set({ isLatest: false })
    .where(eq(deliverableSubmissions.deliverableId, data.deliverableId));
  const [result] = await db.insert(deliverableSubmissions).values({ ...data, isLatest: true });
  const insertId = (result as any).insertId as number;
  // Update deliverable status
  await db
    .update(deliverables)
    .set({ status: "submitted" })
    .where(eq(deliverables.id, data.deliverableId));
  return insertId;
}

export async function reviewSubmission(
  submissionId: number,
  reviewStatus: "approved" | "needs_revision",
  reviewedByUserId: number,
  reviewComment: string | null
) {
  const db = await getDb();
  if (!db) return;
  const rows = await db
    .select()
    .from(deliverableSubmissions)
    .where(eq(deliverableSubmissions.id, submissionId))
    .limit(1);
  const sub = rows[0];
  if (!sub) return;

  await db
    .update(deliverableSubmissions)
    .set({ reviewStatus, reviewedByUserId, reviewedAt: new Date(), reviewComment })
    .where(eq(deliverableSubmissions.id, submissionId));

  await db
    .update(deliverables)
    .set({ status: reviewStatus })
    .where(eq(deliverables.id, sub.deliverableId));
}

// ─── Deliverable Comments ─────────────────────────────────────────────────────

export async function getDeliverableComments(deliverableId: number) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(deliverableComments)
    .where(eq(deliverableComments.deliverableId, deliverableId))
    .orderBy(deliverableComments.createdAt);
}

export async function addDeliverableComment(data: typeof deliverableComments.$inferInsert) {
  const db = await getDb();
  if (!db) return null;
  const [result] = await db.insert(deliverableComments).values(data);
  return (result as any).insertId as number;
}

// ─── Venue ────────────────────────────────────────────────────────────────────

export async function getVenueFloors() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(venueFloors).orderBy(venueFloors.floorNumber);
}

export async function getVenueFloorById(id: number) {
  const db = await getDb();
  if (!db) return null;
  const rows = await db.select().from(venueFloors).where(eq(venueFloors.id, id)).limit(1);
  return rows[0] ?? null;
}

export async function upsertVenueFloor(data: typeof venueFloors.$inferInsert) {
  const db = await getDb();
  if (!db) return null;
  if (data.id) {
    // Only update fields that are explicitly provided (not undefined)
    const updateFields: Partial<typeof venueFloors.$inferInsert> = {};
    if (data.floorNumber !== undefined && data.floorNumber !== 0) updateFields.floorNumber = data.floorNumber;
    if (data.name !== undefined && data.name !== "") updateFields.name = data.name;
    if (data.description !== undefined) updateFields.description = data.description;
    if (data.imageKey !== undefined) updateFields.imageKey = data.imageKey;
    if (data.imageUrl !== undefined) updateFields.imageUrl = data.imageUrl;
    if (data.imageWidth !== undefined) updateFields.imageWidth = data.imageWidth;
    if (data.imageHeight !== undefined) updateFields.imageHeight = data.imageHeight;
    if (Object.keys(updateFields).length > 0) {
      await db.update(venueFloors).set(updateFields).where(eq(venueFloors.id, data.id));
    }
    return data.id;
  } else {
    const [result] = await db.insert(venueFloors).values(data);
    return (result as any).insertId as number;
  }
}

export async function getVenueBooths(floorId?: number) {
  const db = await getDb();
  if (!db) return [];
  if (floorId !== undefined) {
    return db.select().from(venueBooths).where(eq(venueBooths.venueFloorId, floorId)).orderBy(venueBooths.boothNumber);
  }
  return db.select().from(venueBooths).orderBy(venueBooths.venueFloorId, venueBooths.boothNumber);
}

export async function upsertVenueBooth(data: typeof venueBooths.$inferInsert) {
  const db = await getDb();
  if (!db) return null;
  if (data.id) {
    await db.update(venueBooths).set(data).where(eq(venueBooths.id, data.id));
    return data.id;
  } else {
    const [result] = await db.insert(venueBooths).values(data);
    return (result as any).insertId as number;
  }
}

export async function deleteVenueBooth(boothId: number) {
  const db = await getDb();
  if (!db) return;
  await db.delete(venueBooths).where(eq(venueBooths.id, boothId));
}
export async function clearVenueBoothCoordinates(boothId: number) {
  const db = await getDb();
  if (!db) return;
  await db.update(venueBooths).set({ coordinates: null }).where(eq(venueBooths.id, boothId));
}

export async function deleteVenueFloor(floorId: number) {
  const db = await getDb();
  if (!db) return;
  // Delete all booths on this floor first
  await db.delete(venueBooths).where(eq(venueBooths.venueFloorId, floorId));
  await db.delete(venueFloors).where(eq(venueFloors.id, floorId));
}

export async function getAllBoothSpaceContractItems() {
  const db = await getDb();
  if (!db) return [];
  return db
    .select({ boothId: contractLineItems.boothId, sponsorCompanyId: contractLineItems.sponsorCompanyId })
    .from(contractLineItems)
    .where(eq(contractLineItems.itemCategory, "booth_space"));
}

export async function assignBoothToSponsor(boothId: number, sponsorCompanyId: number | null) {
  const db = await getDb();
  if (!db) return;
  await db.update(venueBooths).set({ sponsorCompanyId }).where(eq(venueBooths.id, boothId));
}
export async function updateBoothStatus(boothId: number, status: "pending" | "confirmed", adminNotes?: string | null) {
  const db = await getDb();
  if (!db) return;
  await db.update(venueBooths).set({ status, adminNotes: adminNotes ?? undefined }).where(eq(venueBooths.id, boothId));
}
// ─── Booth Tasks ──────────────────────────────────────────────────────────────
export async function getBoothTasks(boothId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(boothTasks).where(eq(boothTasks.boothId, boothId)).orderBy(boothTasks.sortOrder, boothTasks.createdAt);
}
export async function getBoothTasksBySponsor(sponsorCompanyId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(boothTasks).where(eq(boothTasks.sponsorCompanyId, sponsorCompanyId)).orderBy(boothTasks.sortOrder, boothTasks.createdAt);
}
export async function upsertBoothTask(data: typeof boothTasks.$inferInsert) {
  const db = await getDb();
  if (!db) return null;
  if (data.id) {
    await db.update(boothTasks).set(data).where(eq(boothTasks.id, data.id));
    return data.id;
  } else {
    const [result] = await db.insert(boothTasks).values(data);
    return (result as any).insertId as number;
  }
}
export async function deleteBoothTask(taskId: number) {
  const db = await getDb();
  if (!db) return;
  await db.delete(boothTasks).where(eq(boothTasks.id, taskId));
}
export async function toggleBoothTask(taskId: number, completed: boolean) {
  const db = await getDb();
  if (!db) return;
  await db.update(boothTasks).set({ completedAt: completed ? new Date() : null }).where(eq(boothTasks.id, taskId));
}

// ─── Activity Log ─────────────────────────────────────────────────────────────

export async function logActivity(data: typeof activityLog.$inferInsert) {
  const db = await getDb();
  if (!db) return;
  await db.insert(activityLog).values(data);
}

export async function getActivityLog(sponsorId?: number, limit = 100) {
  const db = await getDb();
  if (!db) return [];
  const q = db.select().from(activityLog);
  if (sponsorId !== undefined) {
    return q
      .where(eq(activityLog.sponsorCompanyId, sponsorId))
      .orderBy(desc(activityLog.createdAt))
      .limit(limit);
  }
  return q.orderBy(desc(activityLog.createdAt)).limit(limit);
}

// ─── Resources ────────────────────────────────────────────────────────────────

// ─── Pass List Entries ───────────────────────────────────────────────────────

export async function getPassListEntries(sponsorCompanyId: number) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(passListEntries)
    .where(eq(passListEntries.sponsorCompanyId, sponsorCompanyId))
    .orderBy(passListEntries.sortOrder, passListEntries.createdAt);
}

export async function upsertPassListEntry(data: typeof passListEntries.$inferInsert) {
  const db = await getDb();
  if (!db) return;
  if (data.id) {
    await db.update(passListEntries).set(data).where(eq(passListEntries.id, data.id));
  } else {
    await db.insert(passListEntries).values(data);
  }
}

export async function deletePassListEntry(id: number) {
  const db = await getDb();
  if (!db) return;
  await db.delete(passListEntries).where(eq(passListEntries.id, id));
}

export async function bulkUpsertPassListEntries(
  sponsorCompanyId: number,
  entries: Array<typeof passListEntries.$inferInsert & { submittedAt?: Date | null }>
) {
  const db = await getDb();
  if (!db) return;
  // Fetch existing rows to preserve submittedAt for already-submitted rows
  const existing = await db.select().from(passListEntries).where(eq(passListEntries.sponsorCompanyId, sponsorCompanyId));
  const existingById = new Map(existing.map(r => [r.id, r]));
  // Delete rows that are no longer in the new list (only non-submitted ones)
  const newIds = new Set(entries.filter(e => e.id).map(e => e.id!));
  const toDelete = existing.filter(r => !newIds.has(r.id) && !r.submittedAt);
  if (toDelete.length > 0) {
    await db.delete(passListEntries).where(
      inArray(passListEntries.id, toDelete.map(r => r.id))
    );
  }
  // Upsert each entry, preserving submittedAt for submitted rows
  for (let i = 0; i < entries.length; i++) {
    const e = entries[i];
    const existingRow = e.id ? existingById.get(e.id) : undefined;
    const preserveSubmittedAt = existingRow?.submittedAt ?? null;
    if (e.id && existingRow) {
      // Update existing row, preserve submittedAt unless explicitly provided
      await db.update(passListEntries).set({
        passType: e.passType,
        firstName: e.firstName ?? null,
        lastName: e.lastName ?? null,
        badgeName: e.badgeName ?? null,
        email: e.email ?? null,
        tshirtSize: e.tshirtSize ?? null,
        sortOrder: i,
        submittedAt: e.submittedAt !== undefined ? e.submittedAt : preserveSubmittedAt,
      }).where(eq(passListEntries.id, e.id));
    } else {
      // Insert new row
      await db.insert(passListEntries).values({
        ...e,
        sponsorCompanyId,
        sortOrder: i,
        submittedAt: null,
      });
    }
  }
}

export async function getResources() {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(resources)
    .where(eq(resources.isActive, true))
    .orderBy(resources.sortOrder);
}

export async function upsertResource(data: typeof resources.$inferInsert) {
  const db = await getDb();
  if (!db) return null;
  if (data.id) {
    await db.update(resources).set(data).where(eq(resources.id, data.id));
    return data.id;
  } else {
    const [result] = await db.insert(resources).values(data);
    return (result as any).insertId as number;
  }
}

export async function deleteResource(id: number) {
  const db = await getDb();
  if (!db) return;
  await db.update(resources).set({ isActive: false }).where(eq(resources.id, id));
}

// ─── Notification Settings ────────────────────────────────────────────────────

export async function getNotificationSettings() {
  const db = await getDb();
  if (!db) return null;
  const rows = await db.select().from(notificationSettings).limit(1);
  return rows[0] ?? null;
}

export async function upsertNotificationSettings(config: object) {
  const db = await getDb();
  if (!db) return;
  const existing = await getNotificationSettings();
  if (existing) {
    await db.update(notificationSettings).set({ config }).where(eq(notificationSettings.id, existing.id));
  } else {
    await db.insert(notificationSettings).values({ config });
  }
}

// ─── Seed helpers ─────────────────────────────────────────────────────────────

export async function seedDefaultData() {
  const db = await getDb();
  if (!db) return;

  // 1. Event settings
  const existing = await getEventSettings();
  if (!existing) {
    await db.insert(eventSettings).values({
      eventName: "VidSummit 2026",
      publicStartDate: "2026-09-29",
      publicEndDate: "2026-10-01",
      venueName: "Irving Convention Center at Las Colinas",
      venueAddress: "500 W Las Colinas Blvd., Irving, TX 75039",
      venueConstraints: {
        noFreightElevator: true,
        elevatorDoorW: "3'11\"",
        elevatorDoorH: "8'",
        elevatorCarW: "5'6\"",
        elevatorCarD: "7'10\"",
        elevatorCarH: "9'9\"",
      },
      floors: [
        { floor: 1, name: "1st Floor", description: "Keynote Hall — highest traffic" },
        { floor: 3, name: "3rd Floor", description: "Workshop level / Brand Activation Areas" },
        { floor: 4, name: "4th Floor", description: "Main Sponsor Floor" },
      ],
      supportContactPrimary: "caroline@vidsummit.com",
      supportContactSecondary: "ginger@vidsummit.com",
      defaultLockReason:
        "You can't fill this out yet because the first 50% payment of your sponsorship hasn't been submitted.",
      defaultLockFallback:
        "Already submitted payment and think this is an error? Reach out to caroline@vidsummit.com and ginger@vidsummit.com.",
    });

    // 2. Event anchors
    const settingsRows = await db.select().from(eventSettings).limit(1);
    const settingsId = settingsRows[0]?.id;
    if (settingsId) {
      await db.insert(eventAnchors).values([
        { eventSettingsId: settingsId, name: "Load-In Day 1", calendarDate: "2026-09-28", description: "Mon Sept 28, 2026 — Load-in begins", sortOrder: 0 },
        { eventSettingsId: settingsId, name: "Event Start", calendarDate: "2026-09-29", description: "Tue Sept 29, 2026 — VidSummit opens", sortOrder: 1 },
        { eventSettingsId: settingsId, name: "Event End", calendarDate: "2026-10-01", description: "Thu Oct 1, 2026 — Teardown", sortOrder: 2 },
      ]);
    }
  }

  // 3. Pipeline stages
  const stagesCount = await db.select({ count: sql<number>`count(*)` }).from(pipelineStages);
  if ((stagesCount[0]?.count ?? 0) === 0) {
    await db.insert(pipelineStages).values([
      { name: "Contract Made", color: "#94a3b8", sortOrder: 0 },
      { name: "Contract Signed", color: "#60a5fa", sortOrder: 1 },
      { name: "Invoice Sent", color: "#f59e0b", sortOrder: 2 },
      { name: "Paid", color: "#22c55e", sortOrder: 3, isTerminal: true },
    ]);
  }

  // 4. Venue floors + booths
  const floorsCount = await db.select({ count: sql<number>`count(*)` }).from(venueFloors);
  if ((floorsCount[0]?.count ?? 0) === 0) {
    const floorDefs = [
      { floorNumber: 1, name: "1st Floor", description: "Keynote Hall — highest traffic" },
      { floorNumber: 3, name: "3rd Floor", description: "Workshop level / Brand Activation Areas" },
      { floorNumber: 4, name: "4th Floor", description: "Main Sponsor Floor" },
    ];
    for (const f of floorDefs) {
      const [res] = await db.insert(venueFloors).values(f);
      const floorId = (res as any).insertId as number;
      const boothRange =
        f.floorNumber === 1 ? 13 : f.floorNumber === 3 ? 18 : 22;
      const boothInserts = Array.from({ length: boothRange }, (_, i) => ({
        venueFloorId: floorId,
        boothNumber: `${f.floorNumber}-${i + 1}`,
      }));
      await db.insert(venueBooths).values(boothInserts);
    }
  }

  // 5. Package presets
  const presetsCount = await db.select({ count: sql<number>`count(*)` }).from(packagePresets);
  if ((presetsCount[0]?.count ?? 0) === 0) {
    await db.insert(packagePresets).values([
      { name: "Headline / Title Sponsor", category: "A", description: "Title-level sponsorship with white-glove service", isWhiteGlove: true, sortOrder: 0 },
      { name: "Premium Hospitality", category: "B", description: "Speaker lunch, dinner, party sponsor", sortOrder: 1 },
      { name: "Speaking", category: "C", description: "Keynote, fireside, workshop, panel", sortOrder: 2 },
      { name: "Activation Space / Booth", category: "D", description: "Booth, lounge, private meeting room, branded areas", sortOrder: 3 },
      { name: "Advertising & Digital", category: "E", description: "Ad roll, email blast, app profile, website logo, signage", sortOrder: 4 },
      { name: "Swag & Physical Branding", category: "F", description: "Welcome bag insert, lanyard, wristband", sortOrder: 5 },
      { name: "Passes & Tickets", category: "G", description: "VIP, GA, and Replay pass allocation", sortOrder: 6 },
      { name: "Logos (Standard)", category: "custom", description: "High-res logo set (white, black, color transparent)", sortOrder: 7 },
    ]);

    // Seed preset templates for Logos preset
    const logoPreset = await db.select().from(packagePresets).where(eq(packagePresets.name, "Logos (Standard)")).limit(1);
    if (logoPreset[0]) {
      await db.insert(presetDeliverableTemplates).values({
        presetId: logoPreset[0].id,
        name: "Logo Files (White, Black, Color Transparent)",
        inputType: "file_upload",
        config: {
          accept: ["image/png", "image/jpeg", "image/svg+xml"],
          maxSizeMb: 50,
          minPpi: 300,
          namingConvention: "{COMPANY_NAME}_{POC_NAME}_{VERSION}",
          namingExample: "AcmeCorp_JohnDoe_v1",
          description: "3 high-res transparent files: White, Black, Color. 300 ppi minimum.",
        },
        deadlineAnchorName: "Load-In Day 1",
        deadlineOffsetDays: -35,
        subTasks: [{ label: "Logos approved by team", completed: false }],
        sortOrder: 0,
      });
    }

    // Seed preset templates for Booth preset
    const boothPreset = await db.select().from(packagePresets).where(eq(packagePresets.name, "Activation Space / Booth")).limit(1);
    if (boothPreset[0]) {
      await db.insert(presetDeliverableTemplates).values([
        {
          presetId: boothPreset[0].id,
          name: "Booth Design / Render",
          inputType: "file_upload",
          config: { accept: ["image/png", "image/jpeg", "application/pdf"], maxSizeMb: 100 },
          deadlineAnchorName: "Load-In Day 1",
          deadlineOffsetDays: -14,
          subTasks: [{ label: "Booth Design Approved", completed: false }],
          sortOrder: 0,
        },
        {
          presetId: boothPreset[0].id,
          name: "Certificate of Insurance (COI)",
          inputType: "file_upload",
          config: { accept: ["application/pdf"], maxSizeMb: 20 },
          deadlineAnchorName: "Load-In Day 1",
          deadlineOffsetDays: -14,
          sortOrder: 1,
        },
        {
          presetId: boothPreset[0].id,
          name: "Shipping Path Declaration",
          inputType: "list",
          config: {
            options: [
              "Arrive on load-in days, direct to ICC",
              "Advance via VidSummit-managed receiving (Saltbox)",
              "Advance via Superior Expo Services (SES)",
            ],
          },
          deadlineAnchorName: "Load-In Day 1",
          deadlineOffsetDays: -7,
          sortOrder: 2,
        },
        {
          presetId: boothPreset[0].id,
          name: "Booth Staff / Badge Name List",
          inputType: "list",
          config: { columns: ["Name", "Title", "Email"] },
          deadlineAnchorName: "Load-In Day 1",
          deadlineOffsetDays: -10,
          sortOrder: 3,
        },
      ]);
    }

    // Seed preset templates for Ad Roll
    const adPreset = await db.select().from(packagePresets).where(eq(packagePresets.name, "Advertising & Digital")).limit(1);
    if (adPreset[0]) {
      await db.insert(presetDeliverableTemplates).values({
        presetId: adPreset[0].id,
        name: "Ad Roll Video",
        inputType: "file_upload",
        config: {
          accept: ["video/mp4"],
          maxSizeMb: 500,
          requireAspectRatio: "16:9",
          maxDurationSeconds: 30,
          namingConvention: "{COMPANY_NAME}_{POC_NAME}_{LENGTH}s",
          namingExample: "AcmeCorp_JaneDoe_15s",
          description: "MP4, 16:9, 1080p min (4K preferred). Audio supported.",
        },
        deadlineAnchorName: "Load-In Day 1",
        deadlineOffsetDays: -35,
        subTasks: [{ label: "Ad roll approved", completed: false }],
        sortOrder: 0,
      });
    }

    // Seed preset templates for Passes
    const passPreset = await db.select().from(packagePresets).where(eq(packagePresets.name, "Passes & Tickets")).limit(1);
    if (passPreset[0]) {
      await db.insert(presetDeliverableTemplates).values({
        presetId: passPreset[0].id,
        name: "Pass / Ticket Allocation List",
        inputType: "pass_list",
        config: { columns: ["Name", "Email", "Title", "Pass Type"] },
        deadlineAnchorName: "Load-In Day 1",
        deadlineOffsetDays: -10,
        lockConditions: [{ stageId: 0, stageName: "Paid" }], // will be resolved to actual stage ID at attach time
        lockReasonMessage:
          "You can't fill this out yet because the first 50% payment of your sponsorship hasn't been submitted.",
        lockFallbackMessage:
          "Already submitted payment and think this is an error? Reach out to caroline@vidsummit.com and ginger@vidsummit.com.",
        sortOrder: 0,
      });
    }
  }

  // 6. Notification settings default
  const notifCount = await db.select({ count: sql<number>`count(*)` }).from(notificationSettings);
  if ((notifCount[0]?.count ?? 0) === 0) {
    await db.insert(notificationSettings).values({
      config: {
        reminderDaysBefore: [21, 14, 7, 2],
        overdueEnabled: true,
        weeklyDigestEnabled: true,
      },
    });
  }
}

// ─── Sponsor Payments ─────────────────────────────────────────────────────────
export async function getPaymentsBySponsor(sponsorId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(sponsorPayments)
    .where(eq(sponsorPayments.sponsorCompanyId, sponsorId))
    .orderBy(sponsorPayments.sortOrder);
}
export async function upsertSponsorPayment(data: typeof sponsorPayments.$inferInsert) {
  const db = await getDb();
  if (!db) return null;
  if (data.id) {
    await db.update(sponsorPayments).set(data).where(eq(sponsorPayments.id, data.id));
    return data.id;
  }
  const [result] = await db.insert(sponsorPayments).values(data);
  return (result as any).insertId as number;
}
export async function deleteSponsorPayment(id: number) {
  const db = await getDb();
  if (!db) return;
  await db.delete(sponsorPayments).where(eq(sponsorPayments.id, id));
}

// ─── Shared booth-task seeding helper ────────────────────────────────────────
/**
 * Idempotent: seeds standard booth tasks from Event Settings for a given booth.
 * Skips tasks whose title already exists for that booth (title-based dedup).
 * Safe to call from any router — no duplicate rows will be created.
 */
export async function ensureStandardBoothTasks(
  boothId: number,
  sponsorCompanyId: number,
): Promise<void> {
  const settings = await getEventSettings();
  const standardTasks = (settings?.standardBoothTasks as any[] | null) ?? [];
  if (standardTasks.length === 0) return;

  const existing = await getBoothTasks(boothId);
  const existingTitles = new Set(existing.map((t: any) => t.title));
  const eventDate = settings?.publicStartDate ? new Date(settings.publicStartDate) : null;

  for (let i = 0; i < standardTasks.length; i++) {
    const task = standardTasks[i];
    if (existingTitles.has(task.title)) continue; // idempotent — skip duplicates
    let dueDate: Date | null = null;
    if (eventDate && task.dueDaysBeforeEvent != null) {
      dueDate = new Date(eventDate);
      dueDate.setDate(dueDate.getDate() - task.dueDaysBeforeEvent);
    }
    await upsertBoothTask({
      boothId,
      sponsorCompanyId,
      title: task.title,
      description: task.description ?? null,
      dueDate: dueDate ?? undefined,
      sortOrder: i,
    } as any);
  }
}
