import "dotenv/config";
import mongoose from "mongoose";
import { betterAuth } from "better-auth";
import { mongodbAdapter } from "better-auth/adapters/mongodb";
import { jwt } from "better-auth/plugins";
for (const key of [
  "MONGODB_URI",
  "BETTER_AUTH_SECRET",
  "BETTER_AUTH_URL",
  "CLIENT_URL",
]) {
  if (!process.env[key])
    throw new Error(`Missing environment variable: ${key}`);
}
// Normalize configured origins, not incoming headers. Never trust arbitrary hosts.
const clientOrigin = new URL(process.env.CLIENT_URL!.trim()).origin;
const backendOrigin = new URL(process.env.BETTER_AUTH_URL!.trim()).origin;
await mongoose.connect(process.env.MONGODB_URI!);
export const auth = betterAuth({
  baseURL: backendOrigin,
  secret: process.env.BETTER_AUTH_SECRET,
  database: mongodbAdapter(mongoose.connection.db!),
  trustedOrigins: [clientOrigin],
  emailAndPassword: { enabled: true },
  // Linking requires a signed-in session and Google's verified identity.
  // Never merge existing users simply because their email addresses match.
  account: {
    accountLinking: {
      enabled: true,
      disableImplicitLinking: true,
      allowDifferentEmails: false,
      trustedProviders: [],
    },
  },
  onAPIError: { errorURL: `${clientOrigin}/login` },
  socialProviders:
    process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
      ? {
          google: {
            clientId: process.env.GOOGLE_CLIENT_ID,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET,
          },
        }
      : {},
  plugins: [
    jwt({
      disableSettingJwtHeader: true,
      jwt: {
        issuer: process.env.BETTER_AUTH_URL,
        audience: "eventee-api",
        expirationTime: "5m",
        definePayload: ({ user, session }) => ({
          sub: user.id,
          sessionId: session.id,
        }),
      },
    }),
  ],
});
// Application authorization lives separately from Better Auth's internal records.
export const Profile = mongoose.model(
  "Profile",
  new mongoose.Schema({
    userId: { type: String, required: true, unique: true },
    role: {
      type: String,
      enum: ["attendee", "organizer", "admin"],
      default: "attendee",
    },
    blocked: { type: Boolean, default: false },
    adminRevision: { type: Number, default: 0 },
  }),
);
