import { z } from "zod";
import bcrypt from "bcryptjs";
import { publicProcedure, protectedProcedure, router } from "../_core/trpc";
import { TRPCError } from "@trpc/server";
import { getDb } from "../db";
import { users } from "../../drizzle/schema";
import { eq, and } from "drizzle-orm";
import { getSessionCookieOptions } from "../_core/cookies";
import { COOKIE_NAME } from "../../shared/const";
import { sdk } from "../_core/sdk";

const ONE_MONTH_MS = 30 * 24 * 60 * 60 * 1000;

// Helper: generate a unique openId for password-based sponsor accounts
function makeSponsorOpenId(email: string) {
  return `sponsor_pw_${email.toLowerCase().replace(/[^a-z0-9]/g, "_")}`;
}

export const sponsorAuthRouter = router({
  // Admin sets email + password for a sponsor user
  setCredentials: protectedProcedure
    .input(z.object({
      sponsorCompanyId: z.number(),
      email: z.string().email(),
      password: z.string().min(6),
      name: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      if (ctx.user.role !== "admin" && ctx.user.role !== "staff") {
        throw new TRPCError({ code: "FORBIDDEN" });
      }
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

      // Normalize email consistently before any lookup or save
      const normalizedEmail = input.email.trim().toLowerCase();
      const passwordHash = await bcrypt.hash(input.password, 12);
      const openId = makeSponsorOpenId(normalizedEmail);

      // Collision guard: reject if this email is already used by a DIFFERENT sponsor or by an admin/staff account
      const collision = await db.select({ id: users.id, role: users.role, sponsorCompanyId: users.sponsorCompanyId })
        .from(users)
        .where(eq(users.email, normalizedEmail))
        .limit(5);
      for (const u of collision) {
        if (u.role === "admin" || u.role === "staff") {
          throw new TRPCError({ code: "CONFLICT", message: "This email is already used by an admin or staff account." });
        }
        if (u.sponsorCompanyId !== null && u.sponsorCompanyId !== input.sponsorCompanyId) {
          throw new TRPCError({ code: "CONFLICT", message: "This email is already assigned to a different sponsor company." });
        }
      }

      // Upsert: find existing user by openId (stable per normalized email), else create
      const existing = await db.select().from(users)
        .where(eq(users.openId, openId))
        .limit(1);

      if (existing.length > 0) {
        await db.update(users)
          .set({
            email: normalizedEmail,
            passwordHash,
            sponsorCompanyId: input.sponsorCompanyId,
            name: input.name ?? existing[0].name,
            loginMethod: "password",
          })
          .where(eq(users.id, existing[0].id));
        return { success: true, userId: existing[0].id };
      } else {
        await db.insert(users).values({
          openId,
          email: normalizedEmail,
          passwordHash,
          sponsorCompanyId: input.sponsorCompanyId,
          name: input.name ?? normalizedEmail.split("@")[0],
          role: "user",
          loginMethod: "password",
        });
        const created = await db.select().from(users).where(eq(users.openId, openId)).limit(1);
        return { success: true, userId: created[0]?.id };
      }
    }),

  // Get sponsor credentials for a company (admin only, returns email but not password)
  getCredentials: protectedProcedure
    .input(z.object({ sponsorCompanyId: z.number() }))
    .query(async ({ ctx, input }) => {
      if (ctx.user.role !== "admin" && ctx.user.role !== "staff") {
        throw new TRPCError({ code: "FORBIDDEN" });
      }
      const db = await getDb();
      if (!db) return null;
      const result = await db.select({
        id: users.id,
        email: users.email,
        name: users.name,
        loginMethod: users.loginMethod,
      }).from(users)
        .where(and(
          eq(users.sponsorCompanyId, input.sponsorCompanyId),
          eq(users.loginMethod, "password"),
        ))
        .limit(1);
      return result[0] ?? null;
    }),

  // Set or update password for an admin/staff user
  setAdminPassword: protectedProcedure
    .input(z.object({
      userId: z.number(),
      password: z.string().min(6),
    }))
    .mutation(async ({ ctx, input }) => {
      // Only admins can set passwords for other users; anyone can set their own
      if (ctx.user.role !== "admin" && ctx.user.id !== input.userId) {
        throw new TRPCError({ code: "FORBIDDEN" });
      }
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const passwordHash = await bcrypt.hash(input.password, 12);
      await db.update(users)
        .set({ passwordHash, loginMethod: "password" })
        .where(eq(users.id, input.userId));
      return { success: true };
    }),

  // Universal login — works for sponsors (role=user) AND admins/staff
  loginWithPassword: publicProcedure
    .input(z.object({
      email: z.string().email(),
      password: z.string(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

      // Find all users with this email that have a password set
      const result = await db.select().from(users)
        .where(eq(users.email, input.email.toLowerCase()))
        .limit(10);

      // Prefer admin/staff users first, then sponsor users
      const withPassword = result.filter(u => u.passwordHash);
      const user = withPassword.find(u => u.role === "admin" || u.role === "staff")
        ?? withPassword.find(u => u.loginMethod === "password");

      if (!user || !user.passwordHash) {
        throw new TRPCError({ code: "UNAUTHORIZED", message: "Invalid email or password" });
      }

      const valid = await bcrypt.compare(input.password, user.passwordHash);
      if (!valid) {
        throw new TRPCError({ code: "UNAUTHORIZED", message: "Invalid email or password" });
      }

      // Sponsor users must be linked to a company
      if (user.role === "user" && !user.sponsorCompanyId) {
        throw new TRPCError({ code: "FORBIDDEN", message: "This account is not linked to a sponsor company. Please contact the VidSummit team." });
      }

      // Update last signed in
      await db.update(users).set({ lastSignedIn: new Date() }).where(eq(users.id, user.id));

      // Issue session token
      const sessionToken = await sdk.createSessionToken(user.openId, {
        expiresInMs: ONE_MONTH_MS,
        name: user.name ?? user.email ?? "User",
      });

      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.cookie(COOKIE_NAME, sessionToken, { ...cookieOptions, maxAge: ONE_MONTH_MS });

      return { success: true, role: user.role, sponsorCompanyId: user.sponsorCompanyId };
    }),
});
