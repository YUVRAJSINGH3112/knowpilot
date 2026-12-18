import express from "express";

import {
  chat,
  getChatHistory
} from "../controllers/chat.controller";

const router = express.Router();

router.post("/", chat);

router.get("/:sessionId/history", getChatHistory);

export default router;