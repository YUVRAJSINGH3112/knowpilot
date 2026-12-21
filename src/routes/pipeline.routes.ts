import express from "express";
import {
  getJobStatus,
  retryJob
} from "../controllers/pipeline.controller";

const router = express.Router();

router.get("/jobs/:jobId", getJobStatus);

router.post("/jobs/:jobId/retry", retryJob);

export default router;