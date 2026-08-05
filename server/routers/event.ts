import { z } from "zod";
import { protectedProcedure, router } from "../_core/trpc";
import {
  getEventSettings,
  upsertEventSettings,
  getEventAnchors,
  upsertEventAnchor,
  deleteEventAnchor,
  seedDefaultData,
  logActivity,
} from "../db";
import { TRPCError } from "@trpc/server";

function requireAdmin(role: string) {
  if (role !== "admin") throw new TRPCError({ code: "FORBIDDEN", message: "Admin access required." });
}

export const eventRouter = router({
  // Get event settings + anchors
  getSettings: protectedProcedure.query(async () => {
    await seedDefaultData();
    const settings = await getEventSettings();
    if (!settings) return null;
    const anchors = await getEventAnchors(settings.id);
    return { ...settings, anchors };
  }),

  updateSettings: protectedProcedure
    .input(
      z.object({
        eventName: z.string().optional(),
        publicStartDate: z.string().optional(),
        publicEndDate: z.string().optional(),
        venueName: z.string().optional(),
        venueAddress: z.string().optional(),
        venueConstraints: z.any().optional(),
        floors: z.any().optional(),
        supportContactPrimary: z.string().optional(),
        supportContactSecondary: z.string().optional(),
        defaultLockReason: z.string().optional(),
        defaultLockFallback: z.string().optional(),
        standardBoothTasks: z.array(z.object({
          title: z.string(),
          description: z.string().optional(),
          dueDaysBeforeEvent: z.number().optional(),
        })).optional(),
        catalogItems: z.array(z.object({
          id: z.string(),
          label: z.string(),
          category: z.string(),
          itemCategory: z.string(),
          notes: z.string().optional(),
          hasQty: z.boolean().optional(),
          defaultQty: z.number().optional(),
          customSeconds: z.boolean().optional(),
          adDurationSeconds: z.number().optional(),
          discountPercent: z.number().optional(),
          subTasks: z.array(z.object({
            id: z.string(),
            title: z.string(),
            description: z.string().optional(),
          })).optional(),
          deliverables: z.array(z.object({
            id: z.string(),
            name: z.string(),
            inputType: z.string(),
            specifications: z.string().optional(),
          })).optional(),
        })).optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      requireAdmin(ctx.user!.role);
      await upsertEventSettings(input as any);
      await logActivity({
        actorUserId: ctx.user!.id,
        actorName: ctx.user!.name ?? "Admin",
        action: "event_settings.updated",
        entityType: "event_settings",
        diff: { after: input },
      });
      return { success: true };
    }),

  // Anchors
  upsertAnchor: protectedProcedure
    .input(
      z.object({
        id: z.number().optional(),
        eventSettingsId: z.number(),
        name: z.string(),
        calendarDate: z.string(),
        description: z.string().optional(),
        sortOrder: z.number().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      requireAdmin(ctx.user!.role);
      await upsertEventAnchor(input);
      return { success: true };
    }),

  deleteAnchor: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ ctx, input }) => {
      requireAdmin(ctx.user!.role);
      await deleteEventAnchor(input.id);
      return { success: true };
    }),
});
