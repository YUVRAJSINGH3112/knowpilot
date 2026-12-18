import { Document } from "../models/document.model";

export const publishDocument = async (
  documentId: string
): Promise<void> => {
  const document = await Document.findOneAndUpdate(
    {
      _id: documentId,
      isDeleted: false,
      status: "processing",
    },
    {
      $set: {
        status: "completed",
        isPublished: true,
      },
    },
    {
      new: true,
    }
  );

  if (!document) {
    throw new Error("Document could not be published");
  }
};