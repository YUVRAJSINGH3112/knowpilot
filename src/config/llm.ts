// LLM configuration placeholder.
import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { env } from "./env";

export const llm = new ChatGoogleGenerativeAI({
  apiKey: env.GEMINI_API_KEY,
  model: env.CHAT_MODEL,
  temperature: 0
});