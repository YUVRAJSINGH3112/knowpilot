import type { Request, Response } from "express";
import { ingestionQueue } from "../queue/ingestion.queue";
import { Document } from "../models/document.model";

export const getJobStatus = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const jobId = req.params.jobId as string;

    const job = await ingestionQueue.getJob(jobId);

    if (!job) {
      res.status(404).json({
        message: "Job not found"
      });
      return;
    }

    res.status(200).json({
      jobId: job.id,
      documentId: job.data.documentId,
      status: await job.getState(),
      progress: job.progress,
      attemptsMade: job.attemptsMade,
      error: job.failedReason || null
    });

  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Failed to retrieve job status"
    });
  }
};

export const retryJob = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const jobId = req.params.jobId as string;

    const job = await ingestionQueue.getJob(jobId);

    if (!job) {
      res.status(404).json({
        message: "Job not found"
      });
      return;
    }

    const status = await job.getState();

    if (status !== "failed") {
      res.status(409).json({
        message: "Only failed jobs can be retried"
      });
      return;
    }

    const document = await Document.exists({
      _id: job.data.documentId,
      isDeleted: false,
      status: "failed"
    });

    if (!document) {
      res.status(409).json({
        message: "Document is not eligible for retry"
      });
      return;
    }

    await job.retry("failed", {
      resetAttemptsMade: true
    });

    res.status(202).json({
      message: "Job queued for retry successfully",
      jobId: job.id,
      documentId: job.data.documentId,
      status: "queued"
    });

  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Failed to retry job"
    });
  }
};