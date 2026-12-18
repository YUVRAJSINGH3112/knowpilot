import { tool } from "@langchain/core/tools";
import { z } from "zod";
import { Document } from "../../models/document.model";

export const listDocumentsTool = tool(
  async () => {

    const documents = await Document.find({
      isPublished: true,
      isDeleted: false
    }).select("filename totalChunks createdAt");

    return JSON.stringify(documents);
  },
  {
    name: "list_documents",
    description: "List all published and available documents.",
    schema: z.object({})
  }
);