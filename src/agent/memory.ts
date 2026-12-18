import { HumanMessage, AIMessage } from "@langchain/core/messages";
import { Message } from "../models/message.model";

export const getConversationHistory = async (
  sessionId: string
) => {

  const messages = await Message.find({
    sessionId
  })
    .sort({ createdAt: -1, _id: -1 })
    .limit(20);

  return messages.reverse().map((message) => {

    if (message.role === "user") {
      return new HumanMessage(message.content);
    }

    return new AIMessage(message.content);
  });
};