import type { Request, Response } from "express";
import { Document } from "../models/document.model";
import { ingestionQueue } from "../queue/ingestion.queue";

export const uploadDocument = async (
    req: Request,
    res: Response
): Promise<void> => {

    if (!req.file) {
        res.status(400).json({
            message: "No file uploaded"
        });
        return;
    }

    let documentId: string | undefined;

    try {

        // Step 1: Create document in MongoDB
        const document = await Document.create({
            filename: req.file.originalname,
            storagePath: req.file.path,
            mimeType: req.file.mimetype,
            size: req.file.size,
            status: "pending"
        });

        documentId = document._id.toString();

        // Step 2: Add job to BullMQ queue
        const job = await ingestionQueue.add(
            "process-document",
            {
                documentId
            },
            {
                jobId: documentId
            }
        );

        // Step 3: Return immediate response
        res.status(202).json({
            message: "Document queued successfully",
            documentId,
            jobId: job.id,
            status: "queued"
        });

    } catch (error) {

        console.error(error);

        if (documentId) {
            try {
                await Document.findOneAndUpdate(
                    {
                        _id: documentId,
                        status: "pending",
                        isDeleted: false
                    },
                    {
                        $set: {
                            status: "failed",
                            isPublished: false
                        }
                    }
                );
            } catch (updateError) {
                console.error(updateError);
            }
        }

        res.status(500).json({
            message: "Failed to queue document"
        });
    }
};


export const getDocuments = async (
    req: Request,
    res: Response
): Promise<void> => {

    try {

        const documents = await Document.find({
            isDeleted: false
        })
            .select("-storagePath -__v")
            .sort({ createdAt: -1 });

        res.status(200).json(documents);

    } catch (error) {

        console.error(error);

        res.status(500).json({
            message: "Failed to retrieve documents"
        });
    }
};