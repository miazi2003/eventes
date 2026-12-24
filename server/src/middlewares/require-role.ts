import { type RequestHandler } from "express";

export const requireRole =
  (role: string): RequestHandler =>
  (_req, res, next) => {
    if (res.locals.user.role !== role) {
      res
        .status(403)
        .json({ message: "You do not have access to this dashboard" });
      return;
    }
    next();
  };
