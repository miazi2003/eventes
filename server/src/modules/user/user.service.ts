import mongoose from "mongoose";
import { Profile } from "./user.model.js";
import { HttpError } from "../../utils/http-error.js";

export async function listUsers() {
  const users = await mongoose.connection
    .db!.collection("user")
    .find({}, { projection: { name: 1, email: 1 } })
    .toArray();
  const profiles = await Profile.find();
  return users.map((user) => {
    const profile = profiles.find((p) => p.userId === String(user._id));
    return {
      id: String(user._id),
      name: user.name,
      email: user.email,
      role: profile?.role || "attendee",
      blocked: profile?.blocked || false,
    };
  });
}

export async function updateUserAccess(id: string, actorId: string, role: string, blocked: boolean) {
  // Admins cannot remove or block themselves. Two admins cannot demote each other
  // concurrently because each operation also writes its own active admin profile.
  if (id === actorId && (role !== "admin" || blocked))
    throw new HttpError(409, "You cannot demote or block yourself");
  await mongoose.connection.transaction(async (session) => {
    const actor = await Profile.findOneAndUpdate(
      { userId: actorId, role: "admin", blocked: false },
      { $inc: { adminRevision: 1 } },
      { session },
    );
    if (!actor) throw new HttpError(403, "Admin access changed; sign in again");
    if (
      !(await mongoose.connection
        .db!.collection("user")
        .findOne({ _id: new mongoose.Types.ObjectId(id) }, { session }))
    )
      throw new HttpError(404, "User not found");
    await Profile.updateOne(
      { userId: id },
      { $set: { role, blocked } },
      { upsert: true, runValidators: true, session },
    );
  });
}
