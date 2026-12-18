// Environment configuration placeholder.
import "dotenv/config";

export const env = {
  // Server
  PORT: Number(process.env.PORT || 3000),
  NODE_ENV: process.env.NODE_ENV || "development",

  // MongoDB
  MONGO_URI: process.env.MONGO_URI || "",

  // Redis
  REDIS_HOST: process.env.REDIS_HOST || "localhost",
  REDIS_PORT: Number(process.env.REDIS_PORT || 6379),

  //pinecone
  PINECONE_API_KEY: process.env.PINECONE_API_KEY!,
  PINECONE_INDEX_NAME: process.env.PINECONE_INDEX_NAME!,

  // Gemini
  GEMINI_API_KEY: process.env.GEMINI_API_KEY,

  // Document ingestion
  CHUNK_SIZE: Number(process.env.CHUNK_SIZE || 500),
  CHUNK_OVERLAP: Number(process.env.CHUNK_OVERLAP || 100),
  EMBEDDING_BATCH_SIZE: Number(process.env.EMBEDDING_BATCH_SIZE || 20),
  EMBEDDING_MODEL: process.env.EMBEDDING_MODEL!,

  // Job queue
  WORKER_CONCURRENCY: Number(process.env.WORKER_CONCURRENCY || 3),
  MAX_RETRIES: Number(process.env.MAX_RETRIES || 3),
  RETRY_DELAY: Number(process.env.RETRY_DELAY || 2000),

  // Retrieval
  TOP_K: Number(process.env.TOP_K || 5),
  SIMILARITY_THRESHOLD: Number(process.env.SIMILARITY_THRESHOLD || 0.7),

  // Agent
  CHAT_MODEL: process.env.CHAT_MODEL!,
  MAX_AGENT_ITERATIONS: Number(process.env.MAX_AGENT_ITERATIONS || 10),
  
};
