import { z } from "zod";
import { protectedProcedure, router } from "../_core/trpc";
import { TRPCError } from "@trpc/server";
import {
  getVenueFloors,
  getVenueFloorById,
  upsertVenueFloor,
  getVenueBooths,
  upsertVenueBooth,
  assignBoothToSponsor,
  updateBoothStatus,
  deleteVenueBooth,
  deleteVenueFloor,
  clearVenueBoothCoordinates,
  getAllBoothSpaceContractItems,
  logActivity,
  ensureStandardBoothTasks,
} from "../db";

function requireAdmin(role: string) {
  if (role !== "admin") throw new TRPCError({ code: "FORBIDDEN", message: "Admin access required." });
}

export const venueRouter = router({
  listFloors: protectedProcedure.query(async () => {
    return getVenueFloors();
  }),

  getFloorWithBooths: protectedProcedure
    .input(z.object({ floorId: z.number() }))
    .query(async ({ input }) => {
      const floor = await getVenueFloorById(input.floorId);
      if (!floor) throw new TRPCError({ code: "NOT_FOUND" });
      const booths = await getVenueBooths(input.floorId);
      return { floor, booths };
    }),

  getAllBooths: protectedProcedure.query(async () => {
    // Pure read — no cleanup or synchronization here.
    return getVenueBooths();
  }),

  getBoothsBySponsor: protectedProcedure
    .input(z.object({ sponsorId: z.number() }))
    .query(async ({ ctx, input }) => {
      // Sponsors can only query their own booths
      if (ctx.user!.role === "user" && ctx.user!.sponsorCompanyId !== input.sponsorId)
        throw new TRPCError({ code: "FORBIDDEN" });
      const all = await getVenueBooths();
      const sponsorBooths = all.filter(b => b.sponsorCompanyId === input.sponsorId);
      // Redact adminNotes from sponsor-facing responses
      if (ctx.user!.role === "user") {
        return sponsorBooths.map(({ adminNotes: _redacted, ...rest }) => rest);
      }
      return sponsorBooths;
    }),

  upsertFloor: protectedProcedure
    .input(
      z.object({
        id: z.number().optional(),
        floorNumber: z.number(),
        name: z.string(),
        description: z.string().optional(),
        imageKey: z.string().optional(),
        imageUrl: z.string().optional(),
        imageWidth: z.number().optional(),
        imageHeight: z.number().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      requireAdmin(ctx.user!.role);
      const id = await upsertVenueFloor(input);
      return { id };
    }),

  upsertBooth: protectedProcedure
    .input(
      z.object({
        id: z.number().optional(),
        venueFloorId: z.number(),
        boothNumber: z.string(),
        sponsorCompanyId: z.number().nullable().optional(),
        coordinates: z.any().optional(),
        label: z.string().optional(),
        status: z.enum(["pending", "confirmed"]).optional(),
        adminNotes: z.string().nullable().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      requireAdmin(ctx.user!.role);
      const id = await upsertVenueBooth(input);
      return { id };
    }),

  updateBoothStatus: protectedProcedure
    .input(z.object({
      boothId: z.number(),
      status: z.enum(["pending", "confirmed"]),
      adminNotes: z.string().nullable().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      requireAdmin(ctx.user!.role);
      await updateBoothStatus(input.boothId, input.status, input.adminNotes);
      return { success: true };
    }),

  assignBooth: protectedProcedure
    .input(
      z.object({
        boothId: z.number(),
        sponsorCompanyId: z.number().nullable(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      requireAdmin(ctx.user!.role);
      await assignBoothToSponsor(input.boothId, input.sponsorCompanyId);
      // Seed standard booth tasks for the new sponsor (idempotent helper)
      if (input.sponsorCompanyId) {
        await ensureStandardBoothTasks(input.boothId, input.sponsorCompanyId);
      }
      await logActivity({
        actorUserId: ctx.user!.id,
        actorName: ctx.user!.name ?? "Admin",
        action: "booth.assigned",
        entityType: "venue_booth",
        entityId: input.boothId,
        sponsorCompanyId: input.sponsorCompanyId ?? undefined,
      });
      return { success: true };
    }),

  deleteBooth: protectedProcedure
    .input(z.object({ boothId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      requireAdmin(ctx.user!.role);
      await deleteVenueBooth(input.boothId);
      await logActivity({
        actorUserId: ctx.user!.id,
        actorName: ctx.user!.name ?? "Admin",
        action: "booth.deleted",
        entityType: "venue_booth",
        entityId: input.boothId,
      });
      return { success: true };
    }),

  clearBoothCoordinates: protectedProcedure
    .input(z.object({ boothId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      requireAdmin(ctx.user!.role);
      await clearVenueBoothCoordinates(input.boothId);
      return { success: true };
    }),

  deleteFloor: protectedProcedure
    .input(z.object({ floorId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      requireAdmin(ctx.user!.role);
      await deleteVenueFloor(input.floorId);
      await logActivity({
        actorUserId: ctx.user!.id,
        actorName: ctx.user!.name ?? "Admin",
        action: "floor.deleted",
        entityType: "venue_floor",
        entityId: input.floorId,
      });
      return { success: true };
    }),

  uploadFloorPlan: protectedProcedure
    .input(
      z.object({
        floorId: z.number(),
        fileName: z.string(),
        base64Data: z.string(),
        mimeType: z.string(),
        width: z.number().optional(),
        height: z.number().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      requireAdmin(ctx.user!.role);
      // Store image as base64 data URL directly in DB to avoid S3/CDN access issues
      const dataUrl = `data:${input.mimeType};base64,${input.base64Data}`;
      await upsertVenueFloor({
        id: input.floorId,
        floorNumber: 0, // will be ignored on update
        name: "",       // will be ignored on update
        imageKey: `floor-${input.floorId}-${Date.now()}-${input.fileName}`,
        imageUrl: dataUrl,
        imageWidth: input.width,
        imageHeight: input.height,
      });
      return { url: dataUrl, key: `floor-${input.floorId}` };
    }),
});
