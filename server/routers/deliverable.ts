import { z } from "zod";
import { protectedProcedure, router } from "../_core/trpc";
import { TRPCError } from "@trpc/server";
import { storagePut } from "../storage";
import {
  getDeliverablesBySponsor,
  getAllDeliverables,
  getDeliverableById,
  createDeliverable,
  updateDeliverable,
  deleteDeliverable,
  getLatestSubmission,
  getSubmissionHistory,
  createSubmission,
  reviewSubmission,
  getDeliverableComments,
  addDeliverableComment,
  logActivity,
} from "../db";
import { validateFileUpload } from "../fileValidation";
import type { FileUploadConfig } from "../../shared/types";

function requireAdmin(role: string) {
  if (role !== "admin") throw new TRPCError({ code: "FORBIDDEN", message: "Admin access required." });
}

function requireAdminOrStaff(role: string) {
  if (role !== "admin" && role !== "staff")
    throw new TRPCError({ code: "FORBIDDEN", message: "Admin or staff access required." });
}

export const deliverableRouter = router({
  // Upload a file for a deliverable — stores to S3 and returns the URL
  uploadFile: protectedProcedure
    .input(z.object({
      deliverableId: z.number(),
      fileName: z.string(),
      base64Data: z.string(),
      mimeType: z.string(),
    }))
    .mutation(async ({ ctx, input }) => {
      const d = await getDeliverableById(input.deliverableId);
      if (!d) throw new TRPCError({ code: "NOT_FOUND" });
      if (ctx.user!.role === "user" && ctx.user!.sponsorCompanyId !== d.sponsorCompanyId)
        throw new TRPCError({ code: "FORBIDDEN" });
      const buffer = Buffer.from(input.base64Data, "base64");
      const storageKey = `deliverables/${d.sponsorCompanyId}/${input.deliverableId}/${Date.now()}-${input.fileName}`;
      const { url } = await storagePut(storageKey, buffer, input.mimeType);
      return { url, key: storageKey, fileName: input.fileName };
    }),

  listBySponsor: protectedProcedure
    .input(z.object({ sponsorId: z.number() }))
    .query(async ({ ctx, input }) => {
      if (ctx.user!.role === "user" && ctx.user!.sponsorCompanyId !== input.sponsorId)
        throw new TRPCError({ code: "FORBIDDEN" });
      const rows = await getDeliverablesBySponsor(input.sponsorId);
      // Enrich submitted deliverables with their latest submission ID so the
      // admin review dialog can open the correct submission without a second fetch.
      const enriched = await Promise.all(
        rows.map(async (d) => {
          if (d.status === "submitted") {
            const sub = await getLatestSubmission(d.id);
            return { ...d, latestSubmissionId: sub?.id ?? null };
          }
          return { ...d, latestSubmissionId: null as number | null };
        })
      );
      return enriched;
    }),

  listAll: protectedProcedure.query(async ({ ctx }) => {
    requireAdminOrStaff(ctx.user!.role);
    return getAllDeliverables();
  }),

  getById: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ ctx, input }) => {
      const d = await getDeliverableById(input.id);
      if (!d) throw new TRPCError({ code: "NOT_FOUND" });
      if (ctx.user!.role === "user" && ctx.user!.sponsorCompanyId !== d.sponsorCompanyId)
        throw new TRPCError({ code: "FORBIDDEN" });
      return d;
    }),

  create: protectedProcedure
    .input(
      z.object({
        sponsorCompanyId: z.number(),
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
        specifications: z.string().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      requireAdmin(ctx.user!.role);
      const id = await createDeliverable({
        ...input,
        isLocked: (input.lockConditions?.length ?? 0) > 0,
      });
      await logActivity({
        actorUserId: ctx.user!.id,
        actorName: ctx.user!.name ?? "Admin",
        action: "deliverable.created",
        entityType: "deliverable",
        entityId: id ?? undefined,
        entityLabel: input.name,
        sponsorCompanyId: input.sponsorCompanyId,
      });
      return { id };
    }),

  update: protectedProcedure
    .input(
      z.object({
        id: z.number(),
        name: z.string().optional(),
        inputType: z
          .enum([
            "file_upload",
            "text",
            "link",
            "list",
            "external_form",
            "acknowledgment",
            "pass_list",
          ])
          .optional(),
        config: z.any().optional(),
        deadlineAnchorName: z.string().optional(),
        deadlineOffsetDays: z.number().optional(),
        lockConditions: z.any().optional(),
        lockReasonMessage: z.string().optional(),
        lockFallbackMessage: z.string().optional(),
        subTasks: z.any().optional(),
        sortOrder: z.number().optional(),
        isLocked: z.boolean().optional(),
        specifications: z.string().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      requireAdmin(ctx.user!.role);
      const { id, ...data } = input;
      await updateDeliverable(id, data);
      return { success: true };
    }),

  delete: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ ctx, input }) => {
      requireAdmin(ctx.user!.role);
      await deleteDeliverable(input.id);
      return { success: true };
    }),

  // Admin-only: directly mark a deliverable as approved or reset to not_started (no submission needed)
  markComplete: protectedProcedure
    .input(z.object({ id: z.number(), completed: z.boolean() }))
    .mutation(async ({ ctx, input }) => {
      requireAdminOrStaff(ctx.user!.role);
      await updateDeliverable(input.id, { status: input.completed ? "approved" : "not_started" });
      return { success: true };
    }),

  // ── Submissions ────────────────────────────────────────────────────────────
  getLatestSubmission: protectedProcedure
    .input(z.object({ deliverableId: z.number() }))
    .query(async ({ ctx, input }) => {
      const d = await getDeliverableById(input.deliverableId);
      if (!d) throw new TRPCError({ code: "NOT_FOUND" });
      if (ctx.user!.role === "user" && ctx.user!.sponsorCompanyId !== d.sponsorCompanyId)
        throw new TRPCError({ code: "FORBIDDEN" });
      return getLatestSubmission(input.deliverableId);
    }),

  getSubmissionHistory: protectedProcedure
    .input(z.object({ deliverableId: z.number() }))
    .query(async ({ ctx, input }) => {
      const d = await getDeliverableById(input.deliverableId);
      if (!d) throw new TRPCError({ code: "NOT_FOUND" });
      if (ctx.user!.role === "user" && ctx.user!.sponsorCompanyId !== d.sponsorCompanyId)
        throw new TRPCError({ code: "FORBIDDEN" });
      return getSubmissionHistory(input.deliverableId);
    }),

  submit: protectedProcedure
    .input(
      z.object({
        deliverableId: z.number(),
        submissionData: z.any(),
        // File metadata for validation (provided by client after upload)
        fileMeta: z
          .object({
            fileName: z.string(),
            mimeType: z.string(),
            sizeBytes: z.number(),
            ppi: z.number().optional(),
            aspectRatio: z.string().optional(),
            durationSeconds: z.number().optional(),
          })
          .optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const d = await getDeliverableById(input.deliverableId);
      if (!d) throw new TRPCError({ code: "NOT_FOUND" });
      if (ctx.user!.role === "user" && ctx.user!.sponsorCompanyId !== d.sponsorCompanyId)
        throw new TRPCError({ code: "FORBIDDEN" });
      if (d.isLocked)
        throw new TRPCError({ code: "FORBIDDEN", message: "This deliverable is currently locked." });

      let validationPassed: boolean | null = null;
      let validationDetails = null;

      // Run file validation if applicable
      if (d.inputType === "file_upload" && input.fileMeta && d.config) {
        const config = d.config as FileUploadConfig;
        const result = validateFileUpload(input.fileMeta, config);
        validationPassed = result.passed;
        validationDetails = result.details;
      }

      const submissionId = await createSubmission({
        deliverableId: input.deliverableId,
        submittedByUserId: ctx.user!.id,
        submissionData: input.submissionData,
        validationPassed,
        validationDetails,
      });

      await logActivity({
        actorUserId: ctx.user!.id,
        actorName: ctx.user!.name ?? "User",
        action: "deliverable.submitted",
        entityType: "deliverable",
        entityId: input.deliverableId,
        entityLabel: d.name,
        sponsorCompanyId: d.sponsorCompanyId,
      });

      return { submissionId, validationPassed, validationDetails };
    }),

  // Batch submit multiple acknowledgment/text/link deliverables at once
  batchSubmit: protectedProcedure
    .input(z.object({
      items: z.array(z.object({
        deliverableId: z.number(),
        submissionData: z.any(),
      }))
    }))
    .mutation(async ({ ctx, input }) => {
      const results: { deliverableId: number; submissionId: number }[] = [];
      for (const item of input.items) {
        const d = await getDeliverableById(item.deliverableId);
        if (!d) continue;
        if (ctx.user!.role === "user" && ctx.user!.sponsorCompanyId !== d.sponsorCompanyId) continue;
        if (d.isLocked) continue;
        const submissionId = await createSubmission({
          deliverableId: item.deliverableId,
          submittedByUserId: ctx.user!.id,
          submissionData: item.submissionData,
          validationPassed: null,
          validationDetails: null,
        });
        await logActivity({
          actorUserId: ctx.user!.id,
          actorName: ctx.user!.name ?? "User",
          action: "deliverable.submitted",
          entityType: "deliverable",
          entityId: item.deliverableId,
          entityLabel: d.name,
          sponsorCompanyId: d.sponsorCompanyId,
        });
        if (submissionId != null) results.push({ deliverableId: item.deliverableId, submissionId: submissionId as number });
      }
      return { submitted: results.length, results };
    }),

  review: protectedProcedure
    .input(
      z.object({
        submissionId: z.number(),
        reviewStatus: z.enum(["approved", "needs_revision"]),
        reviewComment: z.string().nullable(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      requireAdminOrStaff(ctx.user!.role);
      // Enforce: rejection requires a comment
      if (input.reviewStatus === "needs_revision" && !input.reviewComment?.trim()) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "A comment is required when marking a submission as Needs Revision.",
        });
      }
      await reviewSubmission(
        input.submissionId,
        input.reviewStatus,
        ctx.user!.id,
        input.reviewComment
      );
      await logActivity({
        actorUserId: ctx.user!.id,
        actorName: ctx.user!.name ?? "Admin",
        action: `deliverable.${input.reviewStatus}`,
        entityType: "deliverable_submission",
        entityId: input.submissionId,
      });
      return { success: true };
    }),

  // ── Comments ───────────────────────────────────────────────────────────────
  getComments: protectedProcedure
    .input(z.object({ deliverableId: z.number() }))
    .query(async ({ ctx, input }) => {
      const d = await getDeliverableById(input.deliverableId);
      if (!d) throw new TRPCError({ code: "NOT_FOUND" });
      if (ctx.user!.role === "user" && ctx.user!.sponsorCompanyId !== d.sponsorCompanyId)
        throw new TRPCError({ code: "FORBIDDEN" });
      return getDeliverableComments(input.deliverableId);
    }),

  addComment: protectedProcedure
    .input(z.object({ deliverableId: z.number(), body: z.string().min(1) }))
    .mutation(async ({ ctx, input }) => {
      const d = await getDeliverableById(input.deliverableId);
      if (!d) throw new TRPCError({ code: "NOT_FOUND" });
      if (ctx.user!.role === "user" && ctx.user!.sponsorCompanyId !== d.sponsorCompanyId)
        throw new TRPCError({ code: "FORBIDDEN" });
      const id = await addDeliverableComment({
        deliverableId: input.deliverableId,
        authorUserId: ctx.user!.id,
        body: input.body,
      });
      return { id };
    }),
});
