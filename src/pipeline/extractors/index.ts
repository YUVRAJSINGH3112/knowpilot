import { extractPdf } from "./pdf.extractor";
import { extractDocx } from "./docx.extractor";
import { extractTxt } from "./txt.extractor";
import type { ExtractedSection } from "./types";

export const extractText = async (
  filePath: string,
  mimeType: string
): Promise<ExtractedSection[]> => {

  switch (mimeType) {

    case "application/pdf":
      return extractPdf(filePath);

    case "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
      return extractDocx(filePath);

    case "text/plain":
      return extractTxt(filePath);

    default:
      throw new Error("Unsupported file type");

  }
};