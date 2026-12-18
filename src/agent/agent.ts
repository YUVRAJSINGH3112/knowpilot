import { createAgent } from "langchain";
import {
  HumanMessage,
  AIMessage
} from "@langchain/core/messages";

import { llm } from "../config/llm";
import { SYSTEM_PROMPT } from "./prompts";
import { tools } from "./tools";
import { getConversationHistory } from "./memory";
import { extractCitations } from "./citations";

export const agent = createAgent({
  model: llm,
  tools: tools,
  systemPrompt: SYSTEM_PROMPT
});

export const runAgent = async (
  sessionId: string,
  message: string
) => {

  const history = await getConversationHistory(sessionId);

  const inputMessages = [
    ...history,
    new HumanMessage(message)
  ];

  const result = await agent.invoke(
    {
      messages: inputMessages
    },
    {
      recursionLimit: 20
    }
  );

  const newMessages = result.messages.slice(
    inputMessages.length
  );

  const lastMessage =
    result.messages[result.messages.length - 1];

  const answer =
    typeof lastMessage?.content === "string"
      ? lastMessage.content
      : (lastMessage?.content ?? [])
          .map((block) =>
            typeof block === "string"
              ? block
              : "text" in block
                ? block.text
                : ""
          )
          .join("");

  const sources = extractCitations(newMessages);

  const toolsUsed = newMessages.flatMap((msg) => {

    if (msg instanceof AIMessage) {
      return (msg.tool_calls ?? []).map(
        (call) => call.name
      );
    }

    return [];
  });

  return {
    answer,
    sources,
    toolsUsed: [...new Set(toolsUsed)]
  };
};