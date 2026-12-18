import mongoose from "mongoose";
import { env } from "./env";

export const connectDB = async (): Promise<void> => {
  try {
    if (!env.MONGO_URI) {
      throw new Error("MONGO_URI is missing");
    }

    const connection = await mongoose.connect(env.MONGO_URI);

    console.log(
      `MongoDB connected: ${connection.connection.host}`
    );

  } catch (error) {
    console.error("MongoDB connection failed:", error);
    process.exit(1);
  }
};