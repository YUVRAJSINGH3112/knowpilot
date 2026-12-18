import { pineconeIndex } from "../config/pinecone";
import type { EmbeddedChunk } from "./embedder";

export const indexChunks = async (
  chunks: EmbeddedChunk[],
  filename: string
): Promise<void> => {

  const vectors = chunks.map((chunk) => ({
    id: chunk.chunkId,
    values: chunk.embedding,
    metadata: {
      documentId: chunk.documentId,
      chunkId: chunk.chunkId,
      chunkIndex: chunk.chunkIndex,
      filename: filename,
      text: chunk.text,
      ...(chunk.pageNumber !== undefined
        ? { pageNumber: chunk.pageNumber }
        : {}),
      ...(chunk.section !== undefined
        ? { section: chunk.section }
        : {}),
    },
  }));

  const batchSize = 50;

  for (let i = 0; i < vectors.length; i += batchSize) {
    const batch = vectors.slice(i, i + batchSize);

    await pineconeIndex.upsert({records: batch,});
  }
};