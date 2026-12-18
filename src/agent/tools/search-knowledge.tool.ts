import { tool } from "@langchain/core/tools";
import { z } from "zod";
import { Document } from "../../models/document.model";
import { pineconeIndex } from "../../config/pinecone";
import { generateQueryEmbedding } from "../../pipeline/embedder";

export const searchKnowledgeTool = tool(
  async ({ query }) => {

    // Step 1: Get published documents
    const documents = await Document.find({
      isPublished: true,
      isDeleted: false,
      status: "completed"
    }).select("_id");

    if (documents.length === 0) {
      return JSON.stringify({
        results: [],
        message: "No published documents available"
      });
    }

    const documentIds = documents.map(
      document => document._id.toString()
    );

    // Step 2: Generate query embedding
    const queryEmbedding = await generateQueryEmbedding(query);

    // Step 3: Search Pinecone
    const searchResult = await pineconeIndex.query({
      vector: queryEmbedding,
      topK: 5,
      includeMetadata: true,
      includeValues: false,

      filter: {
        documentId: {
          $in: documentIds
        }
      }
    });

    // Step 4: Verify matched documents are still published
    const matchedIds = [
      ...new Set(
        searchResult.matches.map(
          match => String(match.metadata?.documentId)
        )
      )
    ];

    const activeDocuments = await Document.find({
      _id: { $in: documentIds.filter(id => matchedIds.includes(id)) },
      isPublished: true,
      isDeleted: false,
      status: "completed"
    }).select("_id");

    const activeIds = new Set(
      activeDocuments.map(doc => doc._id.toString())
    );

    // Step 5: Format search results
    const results = searchResult.matches
      .filter(match =>
        activeIds.has(String(match.metadata?.documentId))
      )
      .map(match => ({
        chunkId: match.id,
        documentId: match.metadata?.documentId,
        filename: match.metadata?.filename,
        text: match.metadata?.text,
        pageNumber: match.metadata?.pageNumber,
        section: match.metadata?.section,
        score: match.score
      }));

    return JSON.stringify({
      query,
      results
    });
  },
  {
    name: "search_knowledge_base",

    description:
      "Search published knowledge base documents for relevant information using semantic similarity. Use this tool to retrieve evidence before answering knowledge-related questions.",

    schema: z.object({
      query: z.string().trim().min(1).describe(
        "Search query for retrieving relevant document chunks"
      )
    })
  }
);