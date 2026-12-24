import { type RequestHandler } from "express";
import { fromNodeHeaders } from "better-auth/node";
import { createRemoteJWKSet, customFetch, jwtVerify } from "jose";
import { auth, authOrigin, Profile } from "./auth.js";

const verificationKeys = createRemoteJWKSet(
  new URL("/api/auth/jwks", authOrigin),
  // Let jose cache and refresh the keys without invoking another function.
  { [customFetch]: () => auth.api.getJwks({ asResponse: true }) },
);
export const authenticate: RequestHandler = async (req, res, next) => {
  try {
    const token = req.headers.authorization?.match(/^Bearer (.+)$/)?.[1];
    if (!token) {
      res.status(401).json({ message: "JWT required" });
      return;
    }
    const { payload } = await jwtVerify(token, verificationKeys, {
      issuer: authOrigin,
      audience: "eventee-api",
      requiredClaims: ["exp", "sub"],
    });
    // A live session check makes logout effective even before the JWT expires.
    const session = await auth.api.getSession({
      headers: fromNodeHeaders(req.headers),
      query: { disableCookieCache: true },
    });
    if (
      !session ||
      session.user.id !== payload.sub ||
      session.session.id !== payload.sessionId
    ) {
      res.status(401).json({ message: "Session expired" });
      return;
    }
    // Ignore role claims in tokens: permissions always come from MongoDB.
    const profile = await Profile.findOneAndUpdate(
      { userId: session.user.id },
      { $setOnInsert: { userId: session.user.id } },
      { upsert: true, returnDocument: "after" },
    );
    if (profile.blocked) {
      res.status(403).json({ message: "Your account is blocked" });
      return;
    }
    res.locals.user = {
      id: session.user.id,
      name: session.user.name,
      role: profile.role,
    };
    next();
  } catch {
    res.status(401).json({ message: "Authentication failed" });
  }
};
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
