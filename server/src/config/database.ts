import mongoose from "mongoose";

// Module initialization shares this connection across warm Vercel requests.
export async function connectDatabase() {
  await mongoose.connect(process.env.MONGODB_URI!, {
    maxPoolSize: 5,
    maxIdleTimeMS: 60_000,
    serverSelectionTimeoutMS: 10_000,
  });
}
