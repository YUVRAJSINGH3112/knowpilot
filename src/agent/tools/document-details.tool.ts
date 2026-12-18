import { tool } from "@langchain/core/tools";
import { z } from "zod";
import mongoose from "mongoose";
import { Document } from "../../models/document.model";

export const documentDetailsTool = tool(
  async ({ documentId }) => {

    if (!mongoose.isValidObjectId(documentId)) {
      return "Invalid document ID";
    }

    const document = await Document.findOne({
      _id: documentId,
      isPublished: true,
      isDeleted: false
    }).select(
      "filename mimeType size totalChunks createdAt"
    );

    if (!document) {
      return "Document not found";
    }

    return JSON.stringify(document);
  },
  {
    name: "get_document_details",
    description: "Get metadata about a specific published document using its ID.",
    schema: z.object({
      documentId: z.string().describe(
        "MongoDB document ID"
      )
    })
  }
);