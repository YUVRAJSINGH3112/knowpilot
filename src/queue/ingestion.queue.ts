import { Queue } from "bullmq";
import { redisConnection } from "../config/redis";

export const ingestionQueue = new Queue("ingestion", {
    connection: redisConnection
});