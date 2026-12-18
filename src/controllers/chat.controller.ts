import type { Request, Response } from "express";
import mongoose from "mongoose";
import { runAgent } from "../agent/agent";
import { Session } from "../models/session.model";
import { Message } from "../models/message.model";

export const chat = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { sessionId, message } = req.body;

    // Validate message
    if (typeof message !== "string" || !message.trim()) {
      res.status(400).json({
        message: "Message is required",
      });
      return;
    }

    let session;

    // Existing session
    if (sessionId !== undefined) {
      if (
        typeof sessionId !== "string" ||
        !mongoose.isValidObjectId(sessionId)
      ) {
        res.status(400).json({
          message: "Invalid session ID",
        });
        return;
      }

      session = await Session.findById(sessionId);

      if (!session) {
        res.status(404).json({
          message: "Session not found",
        });
        return;
      }
    } else {
      // Create new session
      session = await Session.create({
        title: message.slice(0, 50),
      });
    }

    const currentSessionId = session._id.toString();

    // Execute agent
    const result = await runAgent(currentSessionId, message);

    // Save conversation
    await Message.insertMany([
      {
        sessionId: session._id,
        role: "user",
        content: message,
      },
      {
        sessionId: session._id,
        role: "assistant",
        content: result.answer,
        sources: result.sources,
        toolsUsed: result.toolsUsed,
      },
    ]);

    res.status(200).json({
      sessionId: currentSessionId,
      ...result,
    });

  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Failed to process chat",
    });
  }
};


export const getChatHistory = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { sessionId } = req.params;

    // Validate session ID
    if (
      typeof sessionId !== "string" ||
      !mongoose.isValidObjectId(sessionId)
    ) {
      res.status(400).json({
        message: "Invalid session ID",
      });
      return;
    }

    const session = await Session.findById(sessionId);

    if (!session) {
      res.status(404).json({
        message: "Session not found",
      });
      return;
    }

    const messages = await Message.find({
      sessionId: session._id,
    }).sort({ createdAt: 1, _id: 1 });

    res.status(200).json({
      sessionId,
      messages,
    });

  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Failed to retrieve chat history",
    });
  }
};