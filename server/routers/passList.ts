import { z } from "zod";
import { protectedProcedure, router } from "../_core/trpc";
import { TRPCError } from "@trpc/server";
import {
  getPassListEntries,
  upsertPassListEntry,
  deletePassListEntry,
  bulkUpsertPassListEntries,
  logActivity,
  getDb,
} from "../db";
import { passListEntries, sponsorCompanies } from "../../drizzle/schema";
import { and, eq, isNull } from "drizzle-orm";

function requireAdminOrStaff(role: string) {
  if (role !== "admin" && role !== "staff")
    throw new TRPCError({ code: "FORBIDDEN", message: "Admin or staff access required." });
}

function requireAdmin(role: string) {
  if (role !== "admin") throw new TRPCError({ code: "FORBIDDEN", message: "Admin access required." });
}

const passEntrySchema = z.object({
  id: z.number().optional(),
  passType: z.string().min(1),
  firstName: z.string().nullable().optional(),
  lastName: z.string().nullable().optional(),
  badgeName: z.string().nullable().optional(),
  email: z.string().nullable().optional(),
  tshirtSize: z.string().nullable().optional(),
});

export const passListRouter = router({
  listBySponsor: protectedProcedure
    .input(z.object({ sponsorId: z.number() }))
    .query(async ({ ctx, input }) => {
      if (ctx.user!.role === "user" && ctx.user!.sponsorCompanyId !== input.sponsorId)
        throw new TRPCError({ code: "FORBIDDEN" });
      return getPassListEntries(input.sponsorId);
    }),

  upsert: protectedProcedure
    .input(
      z.object({
        sponsorId: z.number(),
        entry: passEntrySchema,
      })
    )
    .mutation(async ({ ctx, input }) => {
      if (ctx.user!.role === "user" && ctx.user!.sponsorCompanyId !== input.sponsorId)
        throw new TRPCError({ code: "FORBIDDEN" });
      await upsertPassListEntry({ ...input.entry, sponsorCompanyId: input.sponsorId });
      return { success: true };
    }),

  delete: protectedProcedure
    .input(z.object({ id: z.number(), sponsorId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      if (ctx.user!.role === "user" && ctx.user!.sponsorCompanyId !== input.sponsorId)
        throw new TRPCError({ code: "FORBIDDEN" });
      await deletePassListEntry(input.id);
      return { success: true };
    }),

  // Admin adds pass type rows (e.g. "5x General Attendee Pass") for a sponsor
  addPassRows: protectedProcedure
    .input(
      z.object({
        sponsorId: z.number(),
        passType: z.string().min(1),
        count: z.number().min(1).max(200),
      })
    )
    .mutation(async ({ ctx, input }) => {
      requireAdminOrStaff(ctx.user!.role);
      const newRows = Array.from({ length: input.count }, (_, i) => ({
        sponsorCompanyId: input.sponsorId,
        passType: input.passType,
        sortOrder: i,
      }));
      for (const row of newRows) {
        await upsertPassListEntry(row as any);
      }
      return { success: true };
    }),

  bulkSave: protectedProcedure
    .input(
      z.object({
        sponsorId: z.number(),
        entries: z.array(passEntrySchema),
      })
    )
    .mutation(async ({ ctx, input }) => {
      if (ctx.user!.role === "user" && ctx.user!.sponsorCompanyId !== input.sponsorId)
        throw new TRPCError({ code: "FORBIDDEN" });
      // Enforce payment lock — sponsors cannot save passes while locked
      if (ctx.user!.role === "user") {
        const db = await getDb();
        if (db) {
          const [company] = await db.select({ paymentLocked: sponsorCompanies.paymentLocked })
            .from(sponsorCompanies).where(eq(sponsorCompanies.id, input.sponsorId)).limit(1);
          if (company?.paymentLocked)
            throw new TRPCError({ code: "FORBIDDEN", message: "Your account is locked pending first payment. Please contact your coordinator." });
        }
      }
      await bulkUpsertPassListEntries(input.sponsorId, input.entries as any[]);
      await logActivity({
        actorUserId: ctx.user!.id,
        actorName: ctx.user!.name ?? "User",
        action: "pass_list.bulk_saved",
        entityType: "sponsor_company",
        entityId: input.sponsorId,
        entityLabel: `${input.entries.length} passes`,
        sponsorCompanyId: input.sponsorId,
      });
      return { success: true };
    }),

  // Sponsor submits/locks all complete pass rows (firstName + lastName filled)
  submitPasses: protectedProcedure
    .input(z.object({ sponsorId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      if (ctx.user!.role === "user" && ctx.user!.sponsorCompanyId !== input.sponsorId)
        throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      // Enforce payment lock
      if (ctx.user!.role === "user") {
        const [company] = await db.select({ paymentLocked: sponsorCompanies.paymentLocked })
          .from(sponsorCompanies).where(eq(sponsorCompanies.id, input.sponsorId)).limit(1);
        if (company?.paymentLocked)
          throw new TRPCError({ code: "FORBIDDEN", message: "Your account is locked pending first payment. Please contact your coordinator." });
      }
      // Find all unsubmitted rows with firstName + lastName filled
      const rows = await db
        .select()
        .from(passListEntries)
        .where(and(eq(passListEntries.sponsorCompanyId, input.sponsorId), isNull(passListEntries.submittedAt)));
      const toSubmit = rows.filter(r => r.firstName?.trim() && r.lastName?.trim() && r.email?.trim());
      if (toSubmit.length === 0)
        throw new TRPCError({ code: "BAD_REQUEST", message: "No complete passes to submit. Fill in at least First Name and Last Name for each pass." });
      const now = new Date();
      for (const row of toSubmit) {
        await db.update(passListEntries).set({ submittedAt: now }).where(eq(passListEntries.id, row.id));
      }
      await logActivity({
        actorUserId: ctx.user!.id,
        actorName: ctx.user!.name ?? "User",
        action: "pass_list.submitted",
        entityType: "sponsor_company",
        entityId: input.sponsorId,
        entityLabel: `${toSubmit.length} passes submitted`,
        sponsorCompanyId: input.sponsorId,
      });
      return { submitted: toSubmit.length };
    }),

  // Lock in a single pass row by ID
  submitSinglePass: protectedProcedure
    .input(z.object({ passId: z.number(), sponsorId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      if (ctx.user!.role === "user" && ctx.user!.sponsorCompanyId !== input.sponsorId)
        throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      // Enforce payment lock
      if (ctx.user!.role === "user") {
        const [company] = await db.select({ paymentLocked: sponsorCompanies.paymentLocked })
          .from(sponsorCompanies).where(eq(sponsorCompanies.id, input.sponsorId)).limit(1);
        if (company?.paymentLocked)
          throw new TRPCError({ code: "FORBIDDEN", message: "Your account is locked pending first payment." });
      }
      const [row] = await db.select().from(passListEntries).where(eq(passListEntries.id, input.passId)).limit(1);
      if (!row) throw new TRPCError({ code: "NOT_FOUND" });
      if (row.sponsorCompanyId !== input.sponsorId) throw new TRPCError({ code: "FORBIDDEN" });
      if (!row.firstName?.trim() || !row.lastName?.trim())
        throw new TRPCError({ code: "BAD_REQUEST", message: "First name and last name are required before locking in a pass." });
      if (!row.email?.trim())
        throw new TRPCError({ code: "BAD_REQUEST", message: "Email address is required before locking in a pass." });
      if (row.submittedAt)
        throw new TRPCError({ code: "BAD_REQUEST", message: "This pass is already locked in." });
      await db.update(passListEntries).set({ submittedAt: new Date() }).where(eq(passListEntries.id, input.passId));
      return { success: true };
    }),

  // Unlock a previously locked pass row
  unlockPass: protectedProcedure
    .input(z.object({ passId: z.number(), sponsorId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      if (ctx.user!.role === "user" && ctx.user!.sponsorCompanyId !== input.sponsorId)
        throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const [row] = await db.select().from(passListEntries).where(eq(passListEntries.id, input.passId)).limit(1);
      if (!row) throw new TRPCError({ code: "NOT_FOUND" });
      if (row.sponsorCompanyId !== input.sponsorId) throw new TRPCError({ code: "FORBIDDEN" });
      await db.update(passListEntries).set({ submittedAt: null }).where(eq(passListEntries.id, input.passId));
      return { success: true };
    }),

  // Save all entries and lock one specific row (identified by sort order index) in one atomic operation
  // Used when a placeholder row (no id yet) needs to be locked in one click
  saveAndLockPass: protectedProcedure
    .input(z.object({
      sponsorId: z.number(),
      entries: z.array(passEntrySchema),
      lockIndex: z.number(), // index in the entries array to lock after saving
    }))
    .mutation(async ({ ctx, input }) => {
      if (ctx.user!.role === "user" && ctx.user!.sponsorCompanyId !== input.sponsorId)
        throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      // Enforce payment lock
      if (ctx.user!.role === "user") {
        const [company] = await db.select({ paymentLocked: sponsorCompanies.paymentLocked })
          .from(sponsorCompanies).where(eq(sponsorCompanies.id, input.sponsorId)).limit(1);
        if (company?.paymentLocked)
          throw new TRPCError({ code: "FORBIDDEN", message: "Your account is locked pending first payment. Please contact your coordinator." });
      }
      const targetEntry = input.entries[input.lockIndex];
      if (!targetEntry?.firstName?.trim() || !targetEntry?.lastName?.trim())
        throw new TRPCError({ code: "BAD_REQUEST", message: "First name and last name are required before locking in a pass." });
      if (!targetEntry?.email?.trim())
        throw new TRPCError({ code: "BAD_REQUEST", message: "Email address is required before locking in a pass." });
      // Save all entries first
      await bulkUpsertPassListEntries(input.sponsorId, input.entries as any[]);
      // Now find the saved row by sort order and lock it
      const allRows = await db.select().from(passListEntries)
        .where(eq(passListEntries.sponsorCompanyId, input.sponsorId));
      // Find the row at lockIndex by sortOrder
      const rowToLock = allRows.find(r => r.sortOrder === input.lockIndex);
      if (!rowToLock) throw new TRPCError({ code: "NOT_FOUND", message: "Could not find the pass row to lock." });
      if (rowToLock.submittedAt) throw new TRPCError({ code: "BAD_REQUEST", message: "This pass is already locked in." });
      await db.update(passListEntries).set({ submittedAt: new Date() }).where(eq(passListEntries.id, rowToLock.id));
      return { success: true, lockedPassId: rowToLock.id };
    }),
});
