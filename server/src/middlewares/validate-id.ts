import mongoose from "mongoose";
import type { RequestParamHandler } from "express";
import { HttpError } from "../utils/http-error.js";

export const validateId: RequestParamHandler = (_req, _res, next, id) => {
  if (!mongoose.isObjectIdOrHexString(id))
    return next(new HttpError(400, "Invalid ID"));
  next();
};
