import mammoth from "mammoth";
import type { ExtractedSection } from "./types";

export const extractDocx = async (
  filePath: string
): Promise<ExtractedSection[]> => {

  const result = await mammoth.extractRawText({
    path: filePath
  });

  return [
    {
      text: result.value,
      section: "Document body"
    }
  ];
};