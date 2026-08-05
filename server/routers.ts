import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, router } from "./_core/trpc";
import { eventRouter } from "./routers/event";
import { sponsorRouter } from "./routers/sponsor";
import { presetRouter } from "./routers/preset";
import { deliverableRouter } from "./routers/deliverable";
import { venueRouter } from "./routers/venue";
import { adminRouter } from "./routers/admin";
import { resourceRouter } from "./routers/resource";
import { passListRouter } from "./routers/passList";
import { sponsorAuthRouter } from "./routers/sponsorAuth";
import { boothTasksRouter } from "./routers/boothTasks";
export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query((opts) => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
  }),
  event: eventRouter,
  sponsor: sponsorRouter,
  preset: presetRouter,
  deliverable: deliverableRouter,
  venue: venueRouter,
  boothTasks: boothTasksRouter,
  admin: adminRouter,
  resource: resourceRouter,
  passList: passListRouter,
  sponsorAuth: sponsorAuthRouter,
});

export type AppRouter = typeof appRouter;
