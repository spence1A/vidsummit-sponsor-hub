import { z } from "zod";
import { protectedProcedure, router } from "../_core/trpc";
import { TRPCError } from "@trpc/server";
import {
  getBoothTasks,
  getBoothTasksBySponsor,
  upsertBoothTask,
  deleteBoothTask,
  toggleBoothTask,
  ensureStandardBoothTasks,
} from "../db";

function requireAdmin(role: string) {
  if (role !== "admin") throw new TRPCError({ code: "FORBIDDEN", message: "Admin access required." });
}

export const boothTasksRouter = router({
  // Admin: get tasks for a specific booth
  getByBooth: protectedProcedure
    .input(z.object({ boothId: z.number() }))
    .query(async ({ ctx, input }) => {
      requireAdmin(ctx.user!.role);
      return getBoothTasks(input.boothId);
    }),

  // Sponsor or admin: get all tasks for a sponsor's booths
  getBySponsor: protectedProcedure
    .input(z.object({ sponsorId: z.number() }))
    .query(async ({ ctx, input }) => {
      if (ctx.user!.role === "user" && ctx.user!.sponsorCompanyId !== input.sponsorId)
        throw new TRPCError({ code: "FORBIDDEN" });
      return getBoothTasksBySponsor(input.sponsorId);
    }),

  // Admin: create or update a task
  upsert: protectedProcedure
    .input(z.object({
      id: z.number().optional(),
      boothId: z.number(),
      sponsorCompanyId: z.number(),
      title: z.string().min(1),
      description: z.string().nullable().optional(),
      dueDate: z.date().nullable().optional(),
      sortOrder: z.number().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      requireAdmin(ctx.user!.role);
      const id = await upsertBoothTask(input);
      return { id };
    }),

  // Admin: delete a task
  delete: protectedProcedure
    .input(z.object({ taskId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      requireAdmin(ctx.user!.role);
      await deleteBoothTask(input.taskId);
      return { success: true };
    }),

  // Sponsor or admin: toggle task completion
  toggle: protectedProcedure
    .input(z.object({
      taskId: z.number(),
      completed: z.boolean(),
      sponsorId: z.number(),
    }))
    .mutation(async ({ ctx, input }) => {
      if (ctx.user!.role === "user" && ctx.user!.sponsorCompanyId !== input.sponsorId)
        throw new TRPCError({ code: "FORBIDDEN" });
      await toggleBoothTask(input.taskId, input.completed);
      return { success: true };
    }),

  // Admin: sync standard tasks for a booth using Event Settings as source (idempotent)
  syncStandard: protectedProcedure
    .input(z.object({ boothId: z.number(), sponsorCompanyId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      requireAdmin(ctx.user!.role);
      await ensureStandardBoothTasks(input.boothId, input.sponsorCompanyId);
      return { success: true };
    }),

  // Admin: seed standard tasks for a booth (legacy — kept for backward compat)
  seedStandard: protectedProcedure
    .input(z.object({
      boothId: z.number(),
      sponsorCompanyId: z.number(),
      eventDate: z.date().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      requireAdmin(ctx.user!.role);
      // Delegate to the canonical helper (Event Settings as source)
      await ensureStandardBoothTasks(input.boothId, input.sponsorCompanyId);
      return { success: true };
    }),
});
