import app from "./app";
import { env } from "./config/env";
import { connectDB } from "./config/mongodb";
import mongoose from "mongoose";
import { startWorker } from "./queue/ingestion.worker";

const startServer = async () => {
  await connectDB();
  const worker = startWorker();
  worker.on("error", console.error);

  const server = app.listen(env.PORT, () => {
    console.log(`Server running on port ${env.PORT}`);
  });

  const shutdown = (signal: string) => {
    console.log(`${signal} received. Shutting down...`);

    server.close(async () => {
      await mongoose.disconnect();
      process.exit(0);
    });
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
};

startServer();  