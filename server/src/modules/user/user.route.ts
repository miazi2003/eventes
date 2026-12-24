import { Router } from "express";

import { getConnections, getUsers, updateUser, getCurrentUser } from "./user.controller.js";

export const userRoutes = Router();
userRoutes.get("/private/connections", getConnections);
userRoutes.get("/private/admin/users", getUsers);
userRoutes.patch("/private/admin/users/:id", updateUser);
userRoutes.get("/private/me", getCurrentUser);
