import "../config/auth.js";
import { Profile } from "../modules/user/user.model.js";
import mongoose from "mongoose";

async function createAdmin() {
  const email = process.argv[2]?.trim().toLowerCase();
  if (!email) throw new Error("Usage: npm run admin -- registered-email");
  const user = await mongoose.connection
    .db!.collection("user")
    .findOne({ email });
  if (!user) throw new Error("Register this user first");
  // Promoting a user should not silently unblock a blocked account.
  await Profile.updateOne(
    { userId: String(user._id) },
    { $set: { role: "admin" } },
    { upsert: true, runValidators: true },
  );
  console.log("Admin role assigned to", email);
}

try {
  await createAdmin();
} catch (error) {
  console.error(error instanceof Error ? error.message : "Admin setup failed");
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
