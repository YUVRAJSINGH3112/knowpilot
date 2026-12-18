import IORedis from "ioredis";
import { env } from "./env";

export const redisConnection = new IORedis({
    host: env.REDIS_HOST,
    port: env.REDIS_PORT,
    maxRetriesPerRequest: 1,
    enableOfflineQueue: false
});

redisConnection.on("ready", () => {
    console.log("Redis connected successfully");
});

redisConnection.on("error", (error) => {
    console.error("Redis connection error:", error);
});