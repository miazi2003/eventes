import type { ErrorRequestHandler } from "express";
import { HttpError } from "../utils/http-error.js";

export const errorHandler: ErrorRequestHandler = (error: unknown, _req, res, _next) => {
  res.status(error instanceof HttpError ? error.status : 500).json({
    message:
      error instanceof HttpError
        ? error.message
        : "An unexpected server error occurred",
  });
};
