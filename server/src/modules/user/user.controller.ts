import type { RequestHandler } from "express";
import mongoose from "mongoose";
import { fromNodeHeaders } from "better-auth/node";
import { auth } from "../../config/auth.js";
import { HttpError } from "../../utils/http-error.js";
import { listUsers, updateUserAccess } from "./user.service.js";

export const getConnections: RequestHandler = async (req, res) => {
  const accounts = await auth.api.listUserAccounts({
    headers: fromNodeHeaders(req.headers),
  });
  // Only expose connection status, not provider account details.
  res.set("Cache-Control", "no-store");
  res.json({
    googleConnected: accounts.some(
      (account) => account.providerId === "google",
    ),
  });
};

export const getUsers: RequestHandler = async (_req, res) => {
  res.json(await listUsers());
};

export const updateUser: RequestHandler = async (req, res) => {
  const id = String(req.params.id);
  if (!mongoose.isObjectIdOrHexString(id))
    throw new HttpError(400, "Invalid user ID");
  const { role, blocked } = req.body || {};
  if (
    !["attendee", "organizer", "admin"].includes(role) ||
    typeof blocked !== "boolean"
  )
    throw new HttpError(400, "Choose a valid role and blocked status");
  await updateUserAccess(id, res.locals.user.id, role, blocked);
  res.json({ message: "User updated" });
};

export const getCurrentUser: RequestHandler = async (_req, res) => {
  res.json(res.locals.user);
};
