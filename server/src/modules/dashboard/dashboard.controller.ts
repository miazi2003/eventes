import type { RequestHandler } from "express";
import { getOverview } from "./dashboard.service.js";

export const getDashboardOverview: RequestHandler = async (_req, res) => {
  const { id, role } = res.locals.user;
  res.json(await getOverview(id, role));
};

export const getRoleDashboard: RequestHandler = (_req, res) => {
  const { role } = res.locals.user;
  res.json({ message: "Welcome to your " + role + " dashboard", user: res.locals.user });
};
