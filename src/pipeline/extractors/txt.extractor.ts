import { readFile } from "node:fs/promises";
import type { ExtractedSection } from "./types";

export const extractTxt = async (
  filePath: string
): Promise<ExtractedSection[]> => {

  const text = await readFile(filePath, "utf-8");

  return [
    {
      text: text,
      section: "Document body"
    }
  ];
};