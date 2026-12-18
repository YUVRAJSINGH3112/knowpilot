import { GoogleGenerativeAIEmbeddings } from "@langchain/google-genai";
import { env } from "../config/env";
import type { Chunk } from "./chunker";

const embeddingModel = new GoogleGenerativeAIEmbeddings({
  apiKey: env.GEMINI_API_KEY,
  model: env.EMBEDDING_MODEL
});

export interface EmbeddedChunk extends Chunk {
  embedding: number[];
}

export const generateEmbeddings = async (
  chunks: Chunk[]
): Promise<EmbeddedChunk[]> => {

  const embeddedChunks: EmbeddedChunk[] = [];
  const batchSize = env.EMBEDDING_BATCH_SIZE;

  for (let i = 0; i < chunks.length; i += batchSize) {

    const batch = chunks.slice(i, i + batchSize);

    const texts = batch.map((chunk) => chunk.text);

    const vectors = await embeddingModel.embedDocuments(texts);

    batch.forEach((chunk, index) => {
      embeddedChunks.push({
        ...chunk,
        embedding: vectors[index]!
      });
    });
  }

  return embeddedChunks;
};

export const generateQueryEmbedding = async (
  query: string
): Promise<number[]> => {

  const embedding = await embeddingModel.embedQuery(query);

  if (embedding.length === 0) {
    throw new Error("Query embedding generation failed");
  }

  return embedding;
};