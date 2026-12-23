import express from "express";
import cors from "cors";
import { toNodeHandler } from "better-auth/node";
import { authenticate, requireRole } from "./middleware.js";
import { auth } from "./auth.js";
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
// Enable only while diagnosing local requests. Never log bodies or full headers.
if (
  process.env.AUTH_ORIGIN_DEBUG === "true" &&
  process.env.NODE_ENV !== "production"
) {
  app.use((req, res, next) => {
    if (req.path.startsWith("/api/auth/")) {
      res.on("finish", () =>
        console.info(
          "[auth-origin]",
          JSON.stringify({
            path: req.path,
            method: req.method,
            origin: req.get("origin") || null,
            status: res.statusCode,
          }),
        ),
      );
    }
    next();
  });
}
app.use(cors({ origin: process.env.CLIENT_URL, credentials: true }));
// Better Auth must receive the request before express.json consumes its body.
app.all("/api/auth/*splat", toNodeHandler(auth));
app.use(express.json());
app.get("/health", (_req, res) => res.json({ status: "ok" }));
app.use("/api", paymentRoutes);
app.use("/api", dashboardRoutes);
app.use("/api", routes);
app.use("/api/private", authenticate);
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
app.listen(Number(process.env.PORT || 4000), () =>
  console.log("API listening on", process.env.PORT || 4000),
);

// Persistent deadlines make cleanup safe across restarts; the timer only triggers it.
async function cleanup() {
  try {
    await releaseExpiredBookings();
    await recoverPayments();
  } catch (error) {
    console.error("Booking/payment cleanup failed; retrying on next interval");
  }
}
void cleanup();
setInterval(cleanup, 30000).unref();
