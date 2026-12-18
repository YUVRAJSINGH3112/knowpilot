import { Document } from "../models/document.model";
import { extractText } from "./extractors";
import { preprocessSections } from "./preprocessor";
import { chunkSections } from "./chunker";
import { generateEmbeddings } from "./embedder";
import { indexChunks } from "./indexer";
import { publishDocument } from "./publisher";

export const processDocument = async (
    documentId: string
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
        const sections = await extractText(
            document.storagePath,
            document.mimeType
        );

        // Step 2: Preprocess text
        const cleanedSections = preprocessSections(sections);

        if (cleanedSections.length === 0) {
            throw new Error("Document contains no extractable text");
        }

        // Step 3: Generate chunks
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
        await indexChunks(
            embeddedChunks,
            document.filename
        );

        await publishDocument(documentId);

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