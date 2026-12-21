import { Document } from "../models/document.model";
import { extractText } from "./extractors";
import { preprocessSections } from "./preprocessor";
import { chunkSections } from "./chunker";
import { generateEmbeddings } from "./embedder";
import { indexChunks } from "./indexer";
import { publishDocument } from "./publisher";
import type { Job } from "bullmq";

export const processDocument = async (
  documentId: string,
  job: Job
): Promise<void> => {

  const document = await Document.findOneAndUpdate(
    {
      _id: documentId,
      isDeleted: false,
      status: { $in: ["pending", "failed", "processing"] }
    },
    {
      $set: {
        status: "processing",
        isPublished: false
      }
    },
    { new: true }
  );

  if (!document) {
    throw new Error("Document not found or already completed");
  }

  try {

    // Step 1: Extract text
    await job.updateProgress({
      stage: "extracting",
      percentage: 10
    });

    const sections = await extractText(
      document.storagePath,
      document.mimeType
    );

    // Step 2: Preprocess text
    await job.updateProgress({
      stage: "preprocessing",
      percentage: 20
    });

    const cleanedSections = preprocessSections(sections);

    if (cleanedSections.length === 0) {
      throw new Error("Document contains no extractable text");
    }

    // Step 3: Generate chunks
    await job.updateProgress({
      stage: "chunking",
      percentage: 40
    });

    const chunks = await chunkSections(
      documentId,
      cleanedSections,
      1000,
      200
    );

    if (chunks.length === 0) {
      throw new Error("No chunks generated");
    }

    document.totalChunks = chunks.length;
    await document.save();

    // Step 4: Generate embeddings
    await job.updateProgress({
      stage: "embedding",
      percentage: 60
    });

    const embeddedChunks = await generateEmbeddings(chunks);

    if (
      embeddedChunks.length !== chunks.length ||
      embeddedChunks.some(
        chunk => chunk.embedding.length === 0
      )
    ) {
      throw new Error("Invalid or incomplete embeddings");
    }

    // Step 5: Index vectors
    await job.updateProgress({
      stage: "indexing",
      percentage: 80
    });

    await indexChunks(
      embeddedChunks,
      document.filename
    );

    // Step 6: Publish document
    await job.updateProgress({
      stage: "publishing",
      percentage: 90
    });

    await publishDocument(documentId);

    // Step 7: Mark progress as completed
    await job.updateProgress({
      stage: "completed",
      percentage: 100
    });

    console.log(`Document processed: ${documentId}`);

  } catch (error) {

    await Document.findOneAndUpdate(
      {
        _id: documentId,
        isDeleted: false,
        status: "processing"
      },
      {
        $set: {
          status: "failed",
          isPublished: false
        }
      }
    );

    throw error;
  }
};