import express from "express";
import cors from "cors";
import { toNodeHandler } from "better-auth/node";
import { authenticate, requireRole } from "./middleware.js";
import { auth, clientOrigin } from "./auth.js";
import { routes } from "./routes.js";
import { releaseExpiredBookings } from "./bookings.js";
import { HttpError } from "./validation.js";
import { paymentRoutes, webhookRouter } from "./payment-routes.js";
import { dashboardRoutes } from "./dashboard-routes.js";
import { recoverPayments } from "./payments.js";
import { Payment, WebhookReceipt } from "./payment-model.js";
await Payment.init();
await WebhookReceipt.init();
const app = express();
app.use(webhookRouter);
app.use(cors({ origin: clientOrigin, credentials: true }));
app.use("/api/auth/callback", (_req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});
// Better Auth must receive the request before express.json consumes its body.
app.all("/api/auth/*splat", toNodeHandler(auth));
app.use(express.json());
app.get("/health", (_req, res) => res.json({ status: "ok" }));
app.get("/api/cron/cleanup", async (req, res) => {
  res.set("Cache-Control", "no-store");
  const secret = process.env.CRON_SECRET;
  if (!secret || req.get("authorization") !== `Bearer ${secret}`) {
    res.sendStatus(401);
    return;
  }
  await releaseExpiredBookings();
  await recoverPayments();
  res.json({ ok: true });
});
// Authenticate private routes once, before their role and ownership checks.
app.use("/api/private", authenticate);
app.use("/api", paymentRoutes);
app.use("/api", dashboardRoutes);
app.use("/api", routes);
app.get("/api/private/me", (_req, res) => res.json(res.locals.user));
for (const role of ["attendee", "organizer", "admin"]) {
  app.get(`/api/private/${role}`, requireRole(role), (_req, res) =>
    res.json({
      message: `Welcome to your ${role} dashboard`,
      user: res.locals.user,
    }),
  );
}
app.use(
  (
    error: unknown,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction,
  ) =>
    res.status(error instanceof HttpError ? error.status : 500).json({
      message:
        error instanceof HttpError
          ? error.message
          : "An unexpected server error occurred",
    }),
);
export default app;
