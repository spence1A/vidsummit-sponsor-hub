import { z } from "zod";
import { protectedProcedure, router } from "../_core/trpc";
import { storagePut } from "../storage";
import { TRPCError } from "@trpc/server";
import {
  getDb,
  getSponsorCompanies,
  getSponsorCompanyById,
  createSponsorCompany,
  updateSponsorCompany,
  setSponsorStage,
  getSponsorStageHistory,
  getPipelineStages,
  upsertPipelineStage,
  deletePipelineStage,
  reorderPipelineStages,
  getContractLineItems,
  upsertContractLineItem,
  deleteContractLineItem,
  updateContractItemSponsorDetails,
  createDeliverable,
  getPaymentsBySponsor,
  upsertSponsorPayment,
  deleteSponsorPayment,
  assignBoothToSponsor,
  upsertPassListEntry,
  getPassListEntries,
  logActivity,
  getAllUsers,
  getUsersBySponsorCompany,
  getDeliverablesBySponsor,
  getLatestSubmission,
  updateUserRole,
  updateUserSponsorCompany,
  preRegisterUser,
  getEventSettings,
  upsertBoothTask,
  getBoothTasksBySponsor,
  ensureStandardBoothTasks,
} from "../db";

function requireAdminOrStaff(role: string) {
  if (role !== "admin" && role !== "staff")
    throw new TRPCError({ code: "FORBIDDEN", message: "Admin or staff access required." });
}
function requireAdmin(role: string) {
  if (role !== "admin") throw new TRPCError({ code: "FORBIDDEN", message: "Admin access required." });
}

export const sponsorRouter = router({
  // ── Pipeline Stages ──────────────────────────────────────────────────────
  listStages: protectedProcedure.query(async () => {
    return getPipelineStages();
  }),

  upsertStage: protectedProcedure
    .input(
      z.object({
        id: z.number().optional(),
        name: z.string(),
        color: z.string().optional(),
        sortOrder: z.number().optional(),
        isTerminal: z.boolean().optional(),
        unlockItems: z.array(z.string()).optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      requireAdmin(ctx.user!.role);
      await upsertPipelineStage(input);
      return { success: true };
    }),

  deleteStage: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ ctx, input }) => {
      requireAdmin(ctx.user!.role);
      await deletePipelineStage(input.id);
      return { success: true };
    }),

  reorderStages: protectedProcedure
    .input(z.object({ orderedIds: z.array(z.number()) }))
    .mutation(async ({ ctx, input }) => {
      requireAdmin(ctx.user!.role);
      await reorderPipelineStages(input.orderedIds);
      return { success: true };
    }),

  // ── Sponsor Companies ─────────────────────────────────────────────────────
  list: protectedProcedure
    .input(z.object({ includeInactive: z.boolean().optional() }))
    .query(async ({ ctx, input }) => {
      // Sponsor users can only see their own company
      if (ctx.user!.role === "user") {
        const companyId = ctx.user!.sponsorCompanyId;
        if (!companyId) return [];
        const c = await getSponsorCompanyById(companyId);
        return c ? [c] : [];
      }
      return getSponsorCompanies(input.includeInactive);
    }),

  getById: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ ctx, input }) => {
      if (ctx.user!.role === "user" && ctx.user!.sponsorCompanyId !== input.id) {
        throw new TRPCError({ code: "FORBIDDEN" });
      }
      return getSponsorCompanyById(input.id);
    }),

  create: protectedProcedure
    .input(
      z.object({
        legalName: z.string(),
        displayName: z.string().optional(),
        website: z.string().optional(),
        primaryContact: z.any().optional(),
        billingContact: z.any().optional(),
        marketingContact: z.any().optional(),
        shippingContact: z.any().optional(),
        socialHandles: z.any().optional(),
        companyDescription: z.string().optional(),
        contractAmount: z.number().optional(),
        assignedFloor: z.number().optional(),
        assignedBoothNumber: z.string().optional(),
        notes: z.string().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      requireAdmin(ctx.user!.role);
      const id = await createSponsorCompany(input);
      await logActivity({
        actorUserId: ctx.user!.id,
        actorName: ctx.user!.name ?? "Admin",
        action: "sponsor.created",
        entityType: "sponsor_company",
        entityId: id ?? undefined,
        entityLabel: input.legalName,
        diff: { after: input },
      });
      return { id };
    }),

  update: protectedProcedure
    .input(
      z.object({
        id: z.number(),
        legalName: z.string().optional(),
        displayName: z.string().optional(),
        website: z.string().optional(),
        primaryContact: z.any().optional(),
        billingContact: z.any().optional(),
        marketingContact: z.any().optional(),
        shippingContact: z.any().optional(),
        contactsJson: z.any().optional(),
        socialHandles: z.any().optional(),
        companyDescription: z.string().optional(),
        boothStaff: z.any().optional(),
        contractAmount: z.number().optional(),
        assignedFloor: z.number().optional(),
        assignedBoothNumber: z.string().optional(),
        onboardingCompleted: z.boolean().optional(),
        notes: z.string().optional(),
        isActive: z.boolean().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const { id, ...data } = input;
      // Sponsor users can only update their own company's profile fields
      if (ctx.user!.role === "user") {
        if (ctx.user!.sponsorCompanyId !== id) throw new TRPCError({ code: "FORBIDDEN" });
        // Restrict fields sponsor can update
        const allowed = {
          primaryContact: data.primaryContact,
          billingContact: data.billingContact,
          marketingContact: data.marketingContact,
          shippingContact: data.shippingContact,
          contactsJson: data.contactsJson,
          socialHandles: data.socialHandles,
          companyDescription: data.companyDescription,
          boothStaff: data.boothStaff,
          website: data.website,
          onboardingCompleted: data.onboardingCompleted,
        };
        await updateSponsorCompany(id, allowed);
      } else {
        await updateSponsorCompany(id, data);
      }
      await logActivity({
        actorUserId: ctx.user!.id,
        actorName: ctx.user!.name ?? "User",
        action: "sponsor.updated",
        entityType: "sponsor_company",
        entityId: id,
        diff: { after: data },
        sponsorCompanyId: id,
      });
      return { success: true };
    }),

  delete: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ ctx, input }) => {
      requireAdmin(ctx.user!.role);
      const db = await (await import("../db")).getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const { sponsorCompanies: sc, contractLineItems: cli, deliverables: del, passListEntries: ple, activityLog: al, sponsorStageHistory: ssh } = await import("../../drizzle/schema");
      const { eq: eqFn } = await import("drizzle-orm");
      // Delete all related data first
      await db.delete(ple).where(eqFn(ple.sponsorCompanyId, input.id));
      await db.delete(cli).where(eqFn(cli.sponsorCompanyId, input.id));
      await db.delete(del).where(eqFn(del.sponsorCompanyId, input.id));
      await db.delete(ssh).where(eqFn(ssh.sponsorCompanyId, input.id));
      await db.delete(al).where(eqFn(al.sponsorCompanyId, input.id));
      await db.delete(sc).where(eqFn(sc.id, input.id));
      return { success: true };
    }),

  setPaymentLocked: protectedProcedure
    .input(z.object({ sponsorId: z.number(), locked: z.boolean() }))
    .mutation(async ({ ctx, input }) => {
      requireAdmin(ctx.user!.role);
      await updateSponsorCompany(input.sponsorId, { paymentLocked: input.locked } as any);
      await logActivity({
        actorUserId: ctx.user!.id,
        actorName: ctx.user!.name ?? "Admin",
        action: input.locked ? "sponsor.payment_locked" : "sponsor.payment_unlocked",
        entityType: "sponsor_company",
        entityId: input.sponsorId,
        sponsorCompanyId: input.sponsorId,
      });
      return { success: true };
    }),

  setStage: protectedProcedure
    .input(
      z.object({
        sponsorId: z.number(),
        toStageId: z.number(),
        note: z.string().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      requireAdmin(ctx.user!.role);
      const company = await getSponsorCompanyById(input.sponsorId);
      if (!company) throw new TRPCError({ code: "NOT_FOUND" });
      await setSponsorStage(
        input.sponsorId,
        input.toStageId,
        company.currentStageId ?? null,
        ctx.user!.id,
        input.note
      );
      await logActivity({
        actorUserId: ctx.user!.id,
        actorName: ctx.user!.name ?? "Admin",
        action: "sponsor.stage_changed",
        entityType: "sponsor_company",
        entityId: input.sponsorId,
        entityLabel: company.legalName,
        diff: { before: { stageId: company.currentStageId }, after: { stageId: input.toStageId } },
        sponsorCompanyId: input.sponsorId,
      });
      return { success: true };
    }),

  getStageHistory: protectedProcedure
    .input(z.object({ sponsorId: z.number() }))
    .query(async ({ ctx, input }) => {
      if (ctx.user!.role === "user" && ctx.user!.sponsorCompanyId !== input.sponsorId)
        throw new TRPCError({ code: "FORBIDDEN" });
      return getSponsorStageHistory(input.sponsorId);
    }),

  // ── Contract Line Items ────────────────────────────────────────────────────
  getContractItems: protectedProcedure
    .input(z.object({ sponsorId: z.number() }))
    .query(async ({ ctx, input }) => {
      if (ctx.user!.role === "user" && ctx.user!.sponsorCompanyId !== input.sponsorId)
        throw new TRPCError({ code: "FORBIDDEN" });
      return getContractLineItems(input.sponsorId);
    }),

  upsertContractItem: protectedProcedure
    .input(
      z.object({
        id: z.number().optional(),
        sponsorCompanyId: z.number(),
        presetId: z.number().optional(),
        itemCategory: z.enum([
          "ga_tickets", "vip_tickets", "vip_upgrade", "virtual_passes",
          "booth_space", "workshop", "fireside_chat", "panel_session", "main_stage",
          "ad_slot", "swag_bag", "ticket_discount", "app_listing", "signage",
          "vip_party", "special_activation", "payment", "custom",
        ]).optional(),
        label: z.string(),
        description: z.string().optional(),
        quantity: z.number().optional(),
        boothId: z.number().optional().nullable(),
        boothSize: z.string().optional(),
        adDurationSeconds: z.number().optional().nullable(),
        discountPercent: z.number().optional().nullable(),
        sponsorDetails: z.any().optional(),
        notes: z.string().optional(),
        unitPrice: z.number().optional(),
        totalPrice: z.number().optional(),
        sortOrder: z.number().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      requireAdmin(ctx.user!.role);
      const id = await upsertContractLineItem(input);
      await logActivity({
        actorUserId: ctx.user!.id,
        actorName: ctx.user!.name ?? "Admin",
        action: "contract_item.upserted",
        entityType: "contract_line_item",
        entityId: id ?? undefined,
        entityLabel: input.label,
        sponsorCompanyId: input.sponsorCompanyId,
      });
      return { id };
    }),

  deleteContractItem: protectedProcedure
    .input(z.object({ id: z.number(), sponsorCompanyId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      requireAdmin(ctx.user!.role);
      // Look up item before deleting to clear booth assignment if it's a booth_space item
      const items = await getContractLineItems(input.sponsorCompanyId);
      const item = items.find(i => i.id === input.id);
      await deleteContractLineItem(input.id);
      if (item && (item.itemCategory === "booth_space" || item.itemCategory === "special_activation") && item.boothId) {
        await assignBoothToSponsor(item.boothId, null);
      }
      await logActivity({
        actorUserId: ctx.user!.id,
        actorName: ctx.user!.name ?? "Admin",
        action: "contract_item.deleted",
        entityType: "contract_line_item",
        entityId: input.id,
        sponsorCompanyId: input.sponsorCompanyId,
      });
      return { success: true };
    }),

  // Sponsor-fills: upload a file (logo/headshot) for a contract line item
  uploadContractItemAsset: protectedProcedure
    .input(z.object({
      sponsorCompanyId: z.number(),
      contractItemId: z.number(),
      assetKey: z.string(), // which sponsorDetails field this maps to (e.g. "logoUrl", "headshotUrl")
      fileName: z.string(),
      base64Data: z.string(),
      mimeType: z.string(),
    }))
    .mutation(async ({ ctx, input }) => {
      if (ctx.user!.role === "user") {
        if (ctx.user!.sponsorCompanyId !== input.sponsorCompanyId) {
          throw new TRPCError({ code: "FORBIDDEN" });
        }
      } else {
        requireAdminOrStaff(ctx.user!.role);
      }
      const buffer = Buffer.from(input.base64Data, "base64");
      const storageKey = `sponsors/${input.sponsorCompanyId}/items/${input.contractItemId}/${input.assetKey}-${Date.now()}-${input.fileName}`;
      const { url } = await storagePut(storageKey, buffer, input.mimeType);
      // Merge into existing sponsorDetails
      const existing = await getContractLineItems(input.sponsorCompanyId);
      const item = existing.find(i => i.id === input.contractItemId);
      const rawDetails = item?.sponsorDetails;
      const details: Record<string, string> = typeof rawDetails === "string"
        ? (() => { try { return JSON.parse(rawDetails as string); } catch { return {}; } })()
        : (rawDetails as Record<string, string>) ?? {};
      details[input.assetKey] = url;
      await updateContractItemSponsorDetails(input.contractItemId, details);
      await logActivity({
        actorUserId: ctx.user!.id,
        actorName: ctx.user!.name ?? "User",
        action: "contract_item.asset_uploaded",
        entityType: "contract_line_item",
        entityId: input.contractItemId,
        sponsorCompanyId: input.sponsorCompanyId,
      });
      return { url };
    }),

  // Sponsor-fills: update sponsorDetails on a contract line item (sponsor users only)
  updateContractItemDetails: protectedProcedure
    .input(z.object({
      id: z.number(),
      sponsorCompanyId: z.number(),
      sponsorDetails: z.any(),
    }))
    .mutation(async ({ ctx, input }) => {
      // Sponsor users can only update items belonging to their own company
      if (ctx.user!.role === "user") {
        if (ctx.user!.sponsorCompanyId !== input.sponsorCompanyId) {
          throw new TRPCError({ code: "FORBIDDEN" });
        }
      } else {
        requireAdminOrStaff(ctx.user!.role);
      }
      await updateContractItemSponsorDetails(input.id, input.sponsorDetails);
      await logActivity({
        actorUserId: ctx.user!.id,
        actorName: ctx.user!.name ?? "User",
        action: "contract_item.details_updated",
        entityType: "contract_line_item",
        entityId: input.id,
        sponsorCompanyId: input.sponsorCompanyId,
      });
      return { success: true };
    }),

  // ── User management ────────────────────────────────────────────────────────
  // ── Payments ──────────────────────────────────────────────────────────────
  listPayments: protectedProcedure
    .input(z.object({ sponsorId: z.number() }))
    .query(async ({ ctx, input }) => {
      if (ctx.user!.role === "user" && ctx.user!.sponsorCompanyId !== input.sponsorId)
        throw new TRPCError({ code: "FORBIDDEN" });
      return getPaymentsBySponsor(input.sponsorId);
    }),
  upsertPayment: protectedProcedure
    .input(z.object({
      id: z.number().optional(),
      sponsorCompanyId: z.number(),
      label: z.string(),
      amount: z.number().optional().nullable(),
      dueDate: z.date().optional().nullable(),
      paidDate: z.date().optional().nullable(),
      isPaid: z.boolean().optional(),
      receivedAt: z.date().optional().nullable(),
      notes: z.string().optional().nullable(),
      sortOrder: z.number().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      requireAdmin(ctx.user!.role);
      const id = await upsertSponsorPayment(input as any);
      await logActivity({
        actorUserId: ctx.user!.id,
        actorName: ctx.user!.name ?? "Admin",
        action: "payment.upserted",
        entityType: "sponsor_company",
        entityId: input.sponsorCompanyId,
        sponsorCompanyId: input.sponsorCompanyId,
      });
      return { id };
    }),
  deletePayment: protectedProcedure
    .input(z.object({ id: z.number(), sponsorCompanyId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      requireAdmin(ctx.user!.role);
      await deleteSponsorPayment(input.id);
      return { success: true };
    }),
  // Batch add multiple contract items at once with auto-deliverable creation
  batchUpsertContractItems: protectedProcedure
    .input(z.object({
      sponsorCompanyId: z.number(),
      items: z.array(z.object({
        label: z.string(),
        quantity: z.number().optional(),
        boothId: z.number().optional().nullable(),
        itemCategory: z.string().optional(),
        adDurationSeconds: z.number().optional().nullable(),
        discountPercent: z.number().optional().nullable(),
        notes: z.string().optional(),
        // Catalog-driven auto-creation
        catalogSubTasks: z.array(z.object({ id: z.string(), title: z.string(), description: z.string().optional() })).optional(),
        catalogDeliverables: z.array(z.object({ id: z.string(), name: z.string(), inputType: z.string(), specifications: z.string().optional() })).optional(),
        // Whether this item is a ticket-type (creates pass rows + pass_list deliverable)
        isTicketCategory: z.boolean().optional(),
      })),
    }))
    .mutation(async ({ ctx, input }) => {
      requireAdmin(ctx.user!.role);
      const ids: number[] = [];
      // Fetch existing items once so we can update quantity instead of inserting duplicates
      const existingItems = await getContractLineItems(input.sponsorCompanyId);
      for (const item of input.items) {
        // Check if an item with the same label already exists for this sponsor
        const existing = existingItems.find(
          (e: any) => e.label === item.label && e.sponsorCompanyId === input.sponsorCompanyId
        );
        let id: number | null;
        if (existing) {
          // Update: add the new quantity to the existing quantity
          const newQty = (existing.quantity ?? 1) + (item.quantity ?? 1);
          id = await upsertContractLineItem({
            ...existing,
            quantity: newQty,
            // Also update other fields if provided
            boothId: item.boothId ?? existing.boothId,
            adDurationSeconds: item.adDurationSeconds ?? existing.adDurationSeconds,
            discountPercent: item.discountPercent ?? existing.discountPercent,
            notes: item.notes ?? existing.notes,
          });
        } else {
          id = await upsertContractLineItem({
            sponsorCompanyId: input.sponsorCompanyId,
            label: item.label,
            quantity: item.quantity ?? 1,
            boothId: item.boothId,
            itemCategory: item.itemCategory as any,
            adDurationSeconds: item.adDurationSeconds,
            discountPercent: item.discountPercent,
            notes: item.notes,
          });
        }
        if (id) ids.push(id);
        // Sync booth assignment when a booth_space item has a boothId
        if ((item.itemCategory === "booth_space" || item.itemCategory === "special_activation") && item.boothId) {
          await assignBoothToSponsor(item.boothId, input.sponsorCompanyId);
          // Auto-seed standard booth tasks (idempotent helper — no duplicates)
          await ensureStandardBoothTasks(item.boothId!, input.sponsorCompanyId);
        }
        // Auto-create blank pass rows for ticket items (only add missing rows, never duplicate)
        // Supports both hardcoded ticket types and catalog-driven ticket items (isTicketCategory=true)
        const hardcodedTicketPassTypeMap: Record<string, string> = {
          ga_tickets: "general_admission",
          vip_tickets: "vip_ticket",
          virtual_passes: "virtual",
          staff_badge: "staff_badge",
        };
        // For catalog-driven tickets, use the itemCategory as the passType (slugified label as fallback)
        const isTicket = item.isTicketCategory === true || !!(hardcodedTicketPassTypeMap[item.itemCategory ?? ""]);
        const passType = hardcodedTicketPassTypeMap[item.itemCategory ?? ""] 
          ?? (item.isTicketCategory ? (item.itemCategory ?? item.label.toLowerCase().replace(/[^a-z0-9]+/g, "_")) : null);
        if (isTicket && passType && (item.quantity ?? 1) > 0) {
          const qty = item.quantity ?? 1;
          const existingPasses = await getPassListEntries(input.sponsorCompanyId);
          const existingOfType = existingPasses.filter(p => p.passType === passType).length;
          // Always add exactly qty new rows (additive) — each Add/Add More click adds that many passes
          const sortBase = passType === "vip_ticket" ? 0 : passType === "general_admission" ? 1000 : passType === "virtual" ? 2000 : passType === "staff_badge" ? 3000 : 4000;
          for (let i = 0; i < qty; i++) {
            await upsertPassListEntry({
              sponsorCompanyId: input.sponsorCompanyId,
              passType,
              sortOrder: sortBase + existingOfType + i,
            } as any);
          }
          const newTotal = existingOfType + qty;
          // Auto-create a pass_list deliverable for this ticket type if one doesn't exist yet
          const { deliverables: allDeliverables } = await import("../../drizzle/schema");
          const { eq: eqFn, and: andFn } = await import("drizzle-orm");
          const db2 = await getDb();
          if (db2) {
            const passDelivLabel = item.label + " — Attendee List";
            const existingDeliverable = await db2.select().from(allDeliverables)
              .where(andFn(
                eqFn(allDeliverables.sponsorCompanyId, input.sponsorCompanyId),
                eqFn(allDeliverables.inputType, "pass_list"),
              ))
              .limit(1);
            if (existingDeliverable.length === 0) {
              await createDeliverable({
                sponsorCompanyId: input.sponsorCompanyId,
                contractLineItemId: id ?? undefined,
                name: passDelivLabel,
                inputType: "pass_list",
                specifications: `Fill in attendee details for each pass. Total quantity: ${newTotal}`,
              });
            } else {
              await db2.update(allDeliverables)
                .set({ specifications: `Fill in attendee details for each pass. Total quantity: ${newTotal}` })
                .where(eqFn(allDeliverables.id, existingDeliverable[0].id));
            }
          }
        }

        // Build deliverables list: prefer catalog-driven list if provided, else fall back to legacy hardcoded logic
        const cat = item.itemCategory;
        let deliverablesToCreate: Array<{ name: string; inputType: string; specifications?: string; subTasks?: Array<{ label: string; completed: boolean }> }> = [];
        if (item.catalogDeliverables && item.catalogDeliverables.length > 0) {
          // Catalog-driven: use the deliverables defined in Event Settings for this item
          deliverablesToCreate = item.catalogDeliverables.map(d => ({
            name: `${item.label} — ${d.name}`,
            inputType: d.inputType,
            specifications: d.specifications,
          }));
        } else {
          // Legacy fallback for items without catalog deliverables
          if (cat === "workshop" || cat === "fireside_chat" || cat === "panel_session" || cat === "main_stage" || cat === "keynote_stage") {
            deliverablesToCreate.push(
              { name: `${item.label} — Speaker Bio`, inputType: "text", specifications: "150-300 words, third-person" },
              { name: `${item.label} — Headshot`, inputType: "file_upload", specifications: "High-res JPG/PNG, min 1000x1000px" },
              { name: `${item.label} — Session Topic & Description`, inputType: "text", specifications: "Title + 2-3 sentence description" },
            );
          } else if (cat === "signage" || cat === "swag_bag" || cat === "app_listing") {
            deliverablesToCreate.push(
              { name: `${item.label} — Logo (Full Color)`, inputType: "file_upload", specifications: "PNG/SVG, transparent background, min 2000px wide" },
              { name: `${item.label} — Logo (White/Reversed)`, inputType: "file_upload", specifications: "PNG/SVG, white version for dark backgrounds" },
            );
          } else if (cat === "ad_slot") {
            deliverablesToCreate.push(
              { name: `${item.label} — Ad Video`, inputType: "file_upload", specifications: item.adDurationSeconds ? `MP4, ${item.adDurationSeconds}s, 1920x1080` : "MP4, 1920x1080" },
            );
          }
        }
        for (const d of deliverablesToCreate) {
          await createDeliverable({
            sponsorCompanyId: input.sponsorCompanyId,
            contractLineItemId: id ?? undefined,
            name: d.name,
            inputType: d.inputType as any,
            specifications: d.specifications,
            // Attach catalog sub-tasks as the deliverable's subTasks checklist if provided
            subTasks: item.catalogSubTasks && item.catalogSubTasks.length > 0
              ? item.catalogSubTasks.map(st => ({ label: st.title, completed: false }))
              : undefined,
          });
        }
        await logActivity({
          actorUserId: ctx.user!.id,
          actorName: ctx.user!.name ?? "Admin",
          action: "contract_item.upserted",
          entityType: "contract_line_item",
          entityId: id ?? undefined,
          entityLabel: item.label,
          sponsorCompanyId: input.sponsorCompanyId,
        });
      }
      return { ids };
    }),
    listUsers: protectedProcedure.query(async ({ ctx }) => {
    requireAdminOrStaff(ctx.user!.role);
    return getAllUsers();
  }),

  updateUserRole: protectedProcedure
    .input(z.object({ userId: z.number(), role: z.enum(["admin", "staff", "user"]) }))
    .mutation(async ({ ctx, input }) => {
      requireAdmin(ctx.user!.role);
      await updateUserRole(input.userId, input.role);
      return { success: true };
    }),

  assignUserToSponsor: protectedProcedure
    .input(z.object({ userId: z.number(), sponsorCompanyId: z.number().nullable() }))
    .mutation(async ({ ctx, input }) => {
      requireAdmin(ctx.user!.role);
      await updateUserSponsorCompany(input.userId, input.sponsorCompanyId);
      return { success: true };
    }),

  preRegisterUser: protectedProcedure
    .input(
      z.object({
        name: z.string(),
        email: z.string().email(),
        role: z.enum(["admin", "staff", "user"]),
        sponsorCompanyId: z.number().nullable().optional(),
        password: z.string().min(6).optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      requireAdmin(ctx.user!.role);
      await preRegisterUser(input);
      // If a password was provided, hash and store it immediately so the user can log in right away
      if (input.password) {
        const bcrypt = await import("bcryptjs");
        const db = await (await import("../db")).getDb();
        if (db) {
          const { users: usersTable } = await import("../../drizzle/schema");
          const { eq: eqFn } = await import("drizzle-orm");
          const pendingOpenId = `pending:${input.email.toLowerCase().trim()}`;
          const passwordHash = await bcrypt.hash(input.password, 12);
          await db.update(usersTable)
            .set({ passwordHash, loginMethod: "password" })
            .where(eqFn(usersTable.openId, pendingOpenId));
        }
      }
      await logActivity({
        actorUserId: ctx.user!.id,
        actorName: ctx.user!.name ?? "Admin",
        action: "user.pre_registered",
        entityType: "user",
        entityLabel: input.email,
      });
      return { success: true };
    }),

  listUsersBySponsor: protectedProcedure
    .input(z.object({ sponsorCompanyId: z.number() }))
    .query(async ({ ctx, input }) => {
      requireAdmin(ctx.user!.role);
      return getUsersBySponsorCompany(input.sponsorCompanyId);
    }),
  deleteUser: protectedProcedure
    .input(z.object({ userId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      requireAdmin(ctx.user!.role);
      if (ctx.user!.id === input.userId) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "You cannot delete your own account." });
      }
      const db = await (await import("../db")).getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const { users: usersTable } = await import("../../drizzle/schema");
      const { eq: eqFn } = await import("drizzle-orm");
      await db.delete(usersTable).where(eqFn(usersTable.id, input.userId));
      await logActivity({
        actorUserId: ctx.user!.id,
        actorName: ctx.user!.name ?? "Admin",
        action: "user.deleted",
        entityType: "user",
        entityLabel: String(input.userId),
      });
      return { success: true };
    }),

  // ── Unified sponsor creation wizard ──────────────────────────────────────
  // Creates sponsor + contract items + payments in one atomic operation
  createFull: protectedProcedure
    .input(z.object({
      legalName: z.string(),
      displayName: z.string().optional(),
      website: z.string().optional(),
      primaryContact: z.any().optional(),
      contractAmount: z.number().optional(),
      notes: z.string().optional(),
      items: z.array(z.object({
        label: z.string(),
        quantity: z.number().optional(),
        boothId: z.number().optional().nullable(),
        itemCategory: z.string().optional(),
        adDurationSeconds: z.number().optional().nullable(),
        discountPercent: z.number().optional().nullable(),
        catalogSubTasks: z.array(z.object({ id: z.string(), title: z.string(), description: z.string().optional() })).optional(),
        catalogDeliverables: z.array(z.object({ id: z.string(), name: z.string(), inputType: z.string(), specifications: z.string().optional() })).optional(),
        isTicketCategory: z.boolean().optional(),
      })).optional(),
      paymentTerms: z.enum(["split_50_50", "lump_sum"]).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      requireAdmin(ctx.user!.role);
      // 1. Create the sponsor company
      const sponsorId = await createSponsorCompany({
        legalName: input.legalName,
        displayName: input.displayName,
        website: input.website,
        primaryContact: input.primaryContact,
        contractAmount: input.contractAmount,
        notes: input.notes,
      });
      if (!sponsorId) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Failed to create sponsor" });
      await logActivity({
        actorUserId: ctx.user!.id,
        actorName: ctx.user!.name ?? "Admin",
        action: "sponsor.created",
        entityType: "sponsor_company",
        entityId: sponsorId,
        entityLabel: input.legalName,
        diff: { after: { legalName: input.legalName, contractAmount: input.contractAmount } },
      });
      // 2. Add contract items
      if (input.items && input.items.length > 0) {
        const hardcodedTicketPassTypeMap: Record<string, string> = {
          ga_tickets: "general_admission",
          vip_tickets: "vip_ticket",
          virtual_passes: "virtual",
          staff_badge: "staff_badge",
        };
        for (const item of input.items) {
          const id = await upsertContractLineItem({
            sponsorCompanyId: sponsorId,
            label: item.label,
            quantity: item.quantity ?? 1,
            boothId: item.boothId,
            itemCategory: item.itemCategory as any,
            adDurationSeconds: item.adDurationSeconds,
            discountPercent: item.discountPercent,
          });
          if (id) {
            if ((item.itemCategory === "booth_space" || item.itemCategory === "special_activation") && item.boothId) {
              await assignBoothToSponsor(item.boothId, sponsorId);
              // Auto-seed standard booth tasks (idempotent helper — no duplicates)
              await ensureStandardBoothTasks(item.boothId!, sponsorId);
            }
            const isTicket = item.isTicketCategory === true || !!(hardcodedTicketPassTypeMap[item.itemCategory ?? ""]);
            const passType = hardcodedTicketPassTypeMap[item.itemCategory ?? ""]
              ?? (item.isTicketCategory ? (item.itemCategory ?? item.label.toLowerCase().replace(/[^a-z0-9]+/g, "_")) : null);
            if (isTicket && passType && (item.quantity ?? 1) > 0) {
              const qty = item.quantity ?? 1;
              const sortBase = passType === "vip_ticket" ? 0 : passType === "general_admission" ? 1000 : passType === "virtual" ? 2000 : passType === "staff_badge" ? 3000 : 4000;
              for (let i = 0; i < qty; i++) {
                await upsertPassListEntry({ sponsorCompanyId: sponsorId, passType, sortOrder: sortBase + i } as any);
              }
              const { deliverables: allDeliverables } = await import("../../drizzle/schema");
              const { eq: eqFn2, and: andFn2 } = await import("drizzle-orm");
              const db2 = await getDb();
              if (db2) {
                const existingDeliverable = await db2.select().from(allDeliverables)
                  .where(andFn2(eqFn2(allDeliverables.sponsorCompanyId, sponsorId), eqFn2(allDeliverables.inputType, "pass_list")))
                  .limit(1);
                if (existingDeliverable.length === 0) {
                  await createDeliverable({ sponsorCompanyId: sponsorId, contractLineItemId: id, name: item.label + " \u2014 Attendee List", inputType: "pass_list", specifications: `Fill in attendee details. Total: ${qty}` });
                }
              }
            }
            let deliverablesToCreate: Array<{ name: string; inputType: string; specifications?: string }> = [];
            if (item.catalogDeliverables && item.catalogDeliverables.length > 0) {
              deliverablesToCreate = item.catalogDeliverables.map(d => ({ name: `${item.label} \u2014 ${d.name}`, inputType: d.inputType, specifications: d.specifications }));
            } else {
              const cat = item.itemCategory;
              if (cat === "workshop" || cat === "fireside_chat" || cat === "panel_session" || cat === "main_stage" || cat === "keynote_stage") {
                deliverablesToCreate.push(
                  { name: `${item.label} \u2014 Speaker Bio`, inputType: "text", specifications: "150-300 words, third-person" },
                  { name: `${item.label} \u2014 Headshot`, inputType: "file_upload", specifications: "High-res JPG/PNG, min 1000x1000px" },
                  { name: `${item.label} \u2014 Session Topic & Description`, inputType: "text", specifications: "Title + 2-3 sentence description" },
                );
              } else if (cat === "signage" || cat === "swag_bag" || cat === "app_listing") {
                deliverablesToCreate.push(
                  { name: `${item.label} \u2014 Logo (Full Color)`, inputType: "file_upload", specifications: "PNG/SVG, transparent background, min 2000px wide" },
                  { name: `${item.label} \u2014 Logo (White/Reversed)`, inputType: "file_upload", specifications: "PNG/SVG, white version for dark backgrounds" },
                );
              } else if (cat === "ad_slot") {
                deliverablesToCreate.push({ name: `${item.label} \u2014 Ad Video`, inputType: "file_upload", specifications: item.adDurationSeconds ? `MP4, ${item.adDurationSeconds}s, 1920x1080` : "MP4, 1920x1080" });
              }
            }
            for (const d of deliverablesToCreate) {
              await createDeliverable({
                sponsorCompanyId: sponsorId,
                contractLineItemId: id,
                name: d.name,
                inputType: d.inputType as any,
                specifications: d.specifications,
                subTasks: item.catalogSubTasks && item.catalogSubTasks.length > 0
                  ? item.catalogSubTasks.map(st => ({ label: st.title, completed: false }))
                  : undefined,
              });
            }
          }
        }
      }
      // 3. Auto-create payment schedule
      if (input.paymentTerms && input.contractAmount) {
        const amount = input.contractAmount;
        if (input.paymentTerms === "split_50_50") {
          await upsertSponsorPayment({ sponsorCompanyId: sponsorId, label: "First Payment (50% on signing)", amount: Math.round(amount * 0.5 * 100) / 100, sortOrder: 0 } as any);
          await upsertSponsorPayment({ sponsorCompanyId: sponsorId, label: "Second Payment (50% by Sept 26)", amount: Math.round(amount * 0.5 * 100) / 100, dueDate: new Date("2026-09-26"), sortOrder: 1 } as any);
        } else if (input.paymentTerms === "lump_sum") {
          await upsertSponsorPayment({ sponsorCompanyId: sponsorId, label: "Full Payment", amount, sortOrder: 0 } as any);
        }
      }
      return { id: sponsorId };
    }),

  // Collect all uploaded file URLs for a sponsor (contract item assets + deliverable submissions)
  getAllSponsorAssets: protectedProcedure
    .input(z.object({ sponsorId: z.number() }))
    .query(async ({ ctx, input }) => {
      requireAdmin(ctx.user!.role);
      const assets: { name: string; url: string; type: string }[] = [];
      // 1. Contract item sponsorDetails (logoUrl, headshotUrl, adVideoUrl, etc.)
      const items = await getContractLineItems(input.sponsorId);
      for (const item of items) {
        const raw = item.sponsorDetails;
        const details: Record<string, string> = typeof raw === "string"
          ? (() => { try { return JSON.parse(raw); } catch { return {}; } })()
          : (raw as Record<string, string>) ?? {};
        for (const [key, url] of Object.entries(details)) {
          if (typeof url === "string" && (url.startsWith("/manus-storage/") || url.startsWith("http"))) {
            assets.push({ name: `${item.label} \u2014 ${key}`, url, type: key.includes("video") ? "video" : "image" });
          }
        }
      }
      // 2. Deliverable submissions (file_upload type)
      const deliverables = await getDeliverablesBySponsor(input.sponsorId);
      for (const d of deliverables) {
        if (d.inputType !== "file_upload") continue;
        const sub = await getLatestSubmission(d.id);
        if (!sub) continue;
        const data = sub.submissionData as any;
        const url = data?.fileKey ? `/manus-storage/${data.fileKey}` : data?.url;
        if (url) {
          const ext = (data?.fileName ?? "").split(".").pop()?.toLowerCase() ?? "";
          const type = ["mp4","mov","avi","webm"].includes(ext) ? "video" : "image";
          assets.push({ name: `${d.name} (submission)`, url, type });
        }
      }
      return assets;
    }),
});
