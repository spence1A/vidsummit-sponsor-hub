import { z } from "zod";
import { protectedProcedure, router } from "../_core/trpc";
import { TRPCError } from "@trpc/server";
import { getResources, upsertResource, deleteResource } from "../db";
import { storagePut } from "../storage";

function requireAdmin(role: string) {
  if (role !== "admin") throw new TRPCError({ code: "FORBIDDEN", message: "Admin access required." });
}

export const resourceRouter = router({
  list: protectedProcedure.query(async () => {
    return getResources();
  }),

  upsert: protectedProcedure
    .input(
      z.object({
        id: z.number().optional(),
        title: z.string(),
        description: z.string().optional(),
        type: z.string(),
        fileKey: z.string().optional(),
        url: z.string().optional(),
        sortOrder: z.number().optional(),
        isActive: z.boolean().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      requireAdmin(ctx.user!.role);
      const id = await upsertResource(input);
      return { id };
    }),

  delete: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ ctx, input }) => {
      requireAdmin(ctx.user!.role);
      await deleteResource(input.id);
      return { success: true };
    }),

  uploadFile: protectedProcedure
    .input(
      z.object({
        fileName: z.string(),
        base64Data: z.string(),
        mimeType: z.string(),
        title: z.string(),
        description: z.string().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      requireAdmin(ctx.user!.role);
      const buffer = Buffer.from(input.base64Data, "base64");
      const key = `resources/${Date.now()}-${input.fileName}`;
      const { url } = await storagePut(key, buffer, input.mimeType);
      const id = await upsertResource({
        title: input.title,
        description: input.description,
        type: input.mimeType.includes("pdf") ? "pdf" : "document",
        fileKey: key,
        url,
      });
      return { id, url, key };
    }),
});
