import { Worker } from "bullmq";
import { env } from "../config/env";
import { processDocument } from "../pipeline/ingestion.pipeline";

export const startWorker = () => {
    return new Worker(
        "ingestion",
        async (job) => {
           await processDocument(job.data.documentId, job);
        },
        {
            connection: {
                host: env.REDIS_HOST,
                port: env.REDIS_PORT
            },
            concurrency: 2
        }
    );
};