import { z } from "zod";
import { protectedProcedure, router } from "../_core/trpc";
import { TRPCError } from "@trpc/server";
import {
  getSponsorCompanies,
  getAllDeliverables,
  getActivityLog,
  getNotificationSettings,
  upsertNotificationSettings,
  getPipelineStages,
  getEventSettings,
  getEventAnchors,
  getContractLineItems,
  createSponsorCompany,
  getPackagePresets,
  getPresetTemplates,
  createDeliverable,
  upsertContractLineItem,
  getVenueFloors,
  upsertVenueFloor,
  getVenueBooths,
  upsertVenueBooth,
  logActivity,
  getLatestSubmission,
} from "../db";

function requireAdmin(role: string) {
  if (role !== "admin") throw new TRPCError({ code: "FORBIDDEN", message: "Admin access required." });
}
function requireAdminOrStaff(role: string) {
  if (role !== "admin" && role !== "staff")
    throw new TRPCError({ code: "FORBIDDEN", message: "Admin or staff access required." });
}

export const adminRouter = router({
  // ── Master Dashboard Roll-up ───────────────────────────────────────────────
  masterDashboard: protectedProcedure.query(async ({ ctx }) => {
    requireAdminOrStaff(ctx.user!.role);
    const [sponsors, deliverables, stages] = await Promise.all([
      getSponsorCompanies(),
      getAllDeliverables(),
      getPipelineStages(),
    ]);

    // Group deliverables by sponsor
    const deliverablesBySponsor: Record<number, typeof deliverables> = {};
    for (const d of deliverables) {
      if (!deliverablesBySponsor[d.sponsorCompanyId]) {
        deliverablesBySponsor[d.sponsorCompanyId] = [];
      }
      deliverablesBySponsor[d.sponsorCompanyId].push(d);
    }

    // Enrich submitted deliverables with latestSubmissionId for the review queue
    const enrichedSponsors = await Promise.all(
      sponsors.map(async (s) => {
        const sponsorDeliverables = deliverablesBySponsor[s.id] ?? [];
        const total = sponsorDeliverables.length;
        const approved = sponsorDeliverables.filter((d) => d.status === "approved").length;
        const submitted = sponsorDeliverables.filter((d) => d.status === "submitted").length;
        const needsRevision = sponsorDeliverables.filter((d) => d.status === "needs_revision").length;
        const notStarted = sponsorDeliverables.filter((d) => d.status === "not_started").length;
        const currentStage = stages.find((st) => st.id === s.currentStageId) ?? null;

        // Enrich submitted deliverables with latestSubmissionId
        const enrichedDeliverables = await Promise.all(
          sponsorDeliverables.map(async (d) => {
            if (d.status === "submitted") {
              const sub = await getLatestSubmission(d.id);
              return { ...d, latestSubmissionId: sub?.id ?? null };
            }
            return { ...d, latestSubmissionId: null as number | null };
          })
        );

        return {
          ...s,
          currentStage,
          deliverableSummary: { total, approved, submitted, needsRevision, notStarted },
          deliverables: enrichedDeliverables,
        };
      })
    );

    return enrichedSponsors;
  }),

  // ── Activity Log ──────────────────────────────────────────────────────────
  activityLog: protectedProcedure
    .input(z.object({ sponsorId: z.number().optional(), limit: z.number().optional() }))
    .query(async ({ ctx, input }) => {
      requireAdminOrStaff(ctx.user!.role);
      return getActivityLog(input.sponsorId, input.limit ?? 100);
    }),

  // ── Notification Settings ──────────────────────────────────────────────────
  getNotificationSettings: protectedProcedure.query(async ({ ctx }) => {
    requireAdminOrStaff(ctx.user!.role);
    return getNotificationSettings();
  }),

  updateNotificationSettings: protectedProcedure
    .input(
      z.object({
        reminderDaysBefore: z.array(z.number()),
        overdueEnabled: z.boolean(),
        weeklyDigestEnabled: z.boolean(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      requireAdmin(ctx.user!.role);
      await upsertNotificationSettings(input);
      return { success: true };
    }),

  // ── Year-over-Year Clone ───────────────────────────────────────────────────
  cloneEvent: protectedProcedure
    .input(
      z.object({
        newEventName: z.string(),
        newPublicStartDate: z.string(),
        newPublicEndDate: z.string(),
        includeReturningSponsorIds: z.array(z.number()).optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      requireAdmin(ctx.user!.role);

      const currentSettings = await getEventSettings();
      if (!currentSettings) throw new TRPCError({ code: "NOT_FOUND", message: "No event settings found." });

      // Clone event settings (update in-place for single-event model)
      // In a multi-event model this would insert a new row; here we update
      const { upsertEventSettings, upsertEventAnchor } = await import("../db");

      // Compute offset between old and new start dates
      const oldStart = new Date(currentSettings.publicStartDate + "T00:00:00Z");
      const newStart = new Date(input.newPublicStartDate + "T00:00:00Z");
      const dayDiff = Math.round((newStart.getTime() - oldStart.getTime()) / (1000 * 60 * 60 * 24));

      // Update event settings
      await upsertEventSettings({
        eventName: input.newEventName,
        publicStartDate: input.newPublicStartDate,
        publicEndDate: input.newPublicEndDate,
      });

      // Roll forward all anchors by dayDiff
      const anchors = await getEventAnchors(currentSettings.id);
      for (const anchor of anchors) {
        const oldDate = new Date(anchor.calendarDate + "T00:00:00Z");
        oldDate.setUTCDate(oldDate.getUTCDate() + dayDiff);
        await upsertEventAnchor({
          id: anchor.id,
          eventSettingsId: anchor.eventSettingsId,
          name: anchor.name,
          calendarDate: oldDate.toISOString().split("T")[0],
          description: anchor.description ?? undefined,
          sortOrder: anchor.sortOrder,
        });
      }

      // Optionally clone returning sponsors
      const clonedSponsorIds: number[] = [];
      if (input.includeReturningSponsorIds && input.includeReturningSponsorIds.length > 0) {
        const { getSponsorCompanyById } = await import("../db");
        for (const oldId of input.includeReturningSponsorIds) {
          const old = await getSponsorCompanyById(oldId);
          if (!old) continue;
          const newId = await createSponsorCompany({
            legalName: old.legalName,
            displayName: old.displayName ?? undefined,
            website: old.website ?? undefined,
            primaryContact: old.primaryContact,
            billingContact: old.billingContact,
            marketingContact: old.marketingContact,
            shippingContact: old.shippingContact,
            socialHandles: old.socialHandles,
            companyDescription: old.companyDescription ?? undefined,
            previousYearCompanyId: oldId,
            // Reset status
            currentStageId: undefined,
            contractAmount: undefined,
            onboardingCompleted: false,
          });
          if (newId) clonedSponsorIds.push(newId);
        }
      }

      await logActivity({
        actorUserId: ctx.user!.id,
        actorName: ctx.user!.name ?? "Admin",
        action: "event.cloned",
        entityType: "event_settings",
        diff: { after: { newEventName: input.newEventName, clonedSponsorIds } },
      });

      return { success: true, clonedSponsorIds };
    }),
});
