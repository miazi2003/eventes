import express from "express";
import cors from "cors";
import { toNodeHandler } from "better-auth/node";
import { authenticate, requireRole } from "./middleware.js";
import { auth } from "./auth.js";
const app = express();
app.use(cors({ origin: process.env.CLIENT_URL, credentials: true }));
// Better Auth must receive the request before express.json consumes its body.
app.all("/api/auth/*splat", toNodeHandler(auth));
app.use(express.json());
app.get("/health", (_req, res) => res.json({ status: "ok" }));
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
    _err: unknown,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction,
  ) => res.status(500).json({ message: "An unexpected server error occurred" }),
);
app.listen(Number(process.env.PORT || 4000), () =>
  console.log("API listening on", process.env.PORT || 4000),
);
