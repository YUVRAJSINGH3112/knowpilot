import { tool } from "@langchain/core/tools";
import { z } from "zod";

export const clarificationTool = tool(
  async ({ question }) => {
    return JSON.stringify({
      question
    });
  },
  {
    name: "request_clarification",
    description: "Ask for clarification when the user query is ambiguous.",
    schema: z.object({
      question: z.string().describe(
        "A targeted clarification question"
      )
    })
  }
);