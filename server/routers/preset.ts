import { z } from "zod";
import { protectedProcedure, router } from "../_core/trpc";
import { TRPCError } from "@trpc/server";
import {
  getPackagePresets,
  getPackagePresetById,
  upsertPackagePreset,
  getPresetTemplates,
  upsertPresetTemplate,
  deletePresetTemplate,
  createDeliverable,
  getContractLineItems,
  upsertContractLineItem,
  logActivity,
  getPipelineStages,
} from "../db";

function requireAdmin(role: string) {
  if (role !== "admin") throw new TRPCError({ code: "FORBIDDEN", message: "Admin access required." });
}

export const presetRouter = router({
  list: protectedProcedure.query(async () => {
    const presets = await getPackagePresets();
    const withTemplates = await Promise.all(
      presets.map(async (p) => ({
        ...p,
        templates: await getPresetTemplates(p.id),
      }))
    );
    return withTemplates;
  }),

  delete: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ ctx, input }) => {
      requireAdmin(ctx.user!.role);
      const db = await import('../db').then(m => m.getDb());
      if (db) {
        const { packagePresets: pt } = await import('../../drizzle/schema');
        const { eq } = await import('drizzle-orm');
        await db.update(pt).set({ isActive: false }).where(eq(pt.id, input.id));
      }
      return { success: true };
    }),

  getById: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input }) => {
      const preset = await getPackagePresetById(input.id);
      if (!preset) throw new TRPCError({ code: "NOT_FOUND" });
      const templates = await getPresetTemplates(input.id);
      return { ...preset, templates };
    }),

  upsert: protectedProcedure
    .input(
      z.object({
        id: z.number().optional(),
        name: z.string(),
        category: z.enum(["A", "B", "C", "D", "E", "F", "G", "custom"]),
        description: z.string().optional(),
        isWhiteGlove: z.boolean().optional(),
        isActive: z.boolean().optional(),
        sortOrder: z.number().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      requireAdmin(ctx.user!.role);
      const id = await upsertPackagePreset(input);
      return { id };
    }),

  upsertTemplate: protectedProcedure
    .input(
      z.object({
        id: z.number().optional(),
        presetId: z.number(),
        name: z.string(),
        inputType: z.enum([
          "file_upload",
          "text",
          "link",
          "list",
          "external_form",
          "acknowledgment",
          "pass_list",
        ]),
        config: z.any().optional(),
        deadlineAnchorName: z.string().optional(),
        deadlineOffsetDays: z.number().optional(),
        lockConditions: z.any().optional(),
        lockReasonMessage: z.string().optional(),
        lockFallbackMessage: z.string().optional(),
        subTasks: z.any().optional(),
        sortOrder: z.number().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      requireAdmin(ctx.user!.role);
      const id = await upsertPresetTemplate(input);
      return { id };
    }),

  deleteTemplate: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ ctx, input }) => {
      requireAdmin(ctx.user!.role);
      await deletePresetTemplate(input.id);
      return { success: true };
    }),

  /**
   * Attach a preset to a sponsor: creates a contract line item and
   * auto-spawns deliverable instances from the preset's templates.
   */
  attachToSponsor: protectedProcedure
    .input(
      z.object({
        presetId: z.number(),
        sponsorCompanyId: z.number(),
        label: z.string().optional(),
        unitPrice: z.number().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      requireAdmin(ctx.user!.role);
      const preset = await getPackagePresetById(input.presetId);
      if (!preset) throw new TRPCError({ code: "NOT_FOUND", message: "Preset not found." });

      const templates = await getPresetTemplates(input.presetId);

      // Resolve lock conditions: replace placeholder stageId=0 with actual "Paid" stage id
      const stages = await getPipelineStages();
      const paidStage = stages.find((s) => s.name.toLowerCase() === "paid");

      // Create contract line item
      const existingItems = await getContractLineItems(input.sponsorCompanyId);
      const lineItemId = await upsertContractLineItem({
        sponsorCompanyId: input.sponsorCompanyId,
        presetId: input.presetId,
        label: input.label ?? preset.name,
        unitPrice: input.unitPrice,
        totalPrice: input.unitPrice,
        sortOrder: existingItems.length,
      });

      // Spawn deliverables from templates
      const created: number[] = [];
      for (let i = 0; i < templates.length; i++) {
        const t = templates[i];
        // Resolve placeholder lock conditions
        let lockConditions = t.lockConditions as { stageId: number; stageName?: string }[] | null;
        if (lockConditions && paidStage) {
          lockConditions = lockConditions.map((c) =>
            c.stageId === 0 ? { stageId: paidStage.id, stageName: paidStage.name } : c
          );
        }

        const deliverableId = await createDeliverable({
          sponsorCompanyId: input.sponsorCompanyId,
          presetDeliverableTemplateId: t.id,
          contractLineItemId: lineItemId ?? undefined,
          name: t.name,
          inputType: t.inputType,
          config: t.config,
          deadlineAnchorName: t.deadlineAnchorName ?? undefined,
          deadlineOffsetDays: t.deadlineOffsetDays ?? undefined,
          lockConditions,
          lockReasonMessage: t.lockReasonMessage ?? undefined,
          lockFallbackMessage: t.lockFallbackMessage ?? undefined,
          subTasks: t.subTasks,
          sortOrder: i,
          isLocked: (lockConditions?.length ?? 0) > 0,
        });
        if (deliverableId) created.push(deliverableId);
      }

      await logActivity({
        actorUserId: ctx.user!.id,
        actorName: ctx.user!.name ?? "Admin",
        action: "preset.attached",
        entityType: "package_preset",
        entityId: input.presetId,
        entityLabel: preset.name,
        sponsorCompanyId: input.sponsorCompanyId,
        diff: { after: { deliverableIds: created } },
      });

      return { lineItemId, deliverableIds: created };
    }),
});
