import { Router } from "express";
import { requireRole } from "../../middlewares/require-role.js";
import { getDashboardOverview, getRoleDashboard } from "./dashboard.controller.js";

export const dashboardRoutes = Router();
dashboardRoutes.get("/private/overview", getDashboardOverview);
for (const role of ["attendee", "organizer", "admin"]) {
  dashboardRoutes.get("/private/" + role, requireRole(role), getRoleDashboard);
}
