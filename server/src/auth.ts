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
await mongoose.connect(process.env.MONGODB_URI!);
export const auth = betterAuth({
  baseURL: process.env.BETTER_AUTH_URL,
  secret: process.env.BETTER_AUTH_SECRET,
  database: mongodbAdapter(mongoose.connection.db!),
  trustedOrigins: [process.env.CLIENT_URL!],
  emailAndPassword: { enabled: true },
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
  }),
);
