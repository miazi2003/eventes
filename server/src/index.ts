import express from "express";
import cors from "cors";
import { toNodeHandler } from "better-auth/node";
import { auth, clientOrigin } from "./config/auth.js";
import { authenticate } from "./middlewares/authenticate.js";
import { errorHandler } from "./middlewares/error-handler.js";
import { cleanupRoutes, webhookRouter } from "./modules/payment/payment.route.js";
import { Payment, WebhookReceipt } from "./modules/payment/payment.model.js";
import { apiRoutes } from "./routes/index.js";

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
app.use(cleanupRoutes);

// Authenticate private routes once, before their role and ownership checks.
app.use("/api/private", authenticate);
app.use("/api", apiRoutes);
app.use(errorHandler);

export default app;
