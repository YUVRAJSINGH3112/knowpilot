import { PDFParse } from "pdf-parse";
import { readFile } from "node:fs/promises";
import type { ExtractedSection } from "./types";

export const extractPdf = async (
  filePath: string
): Promise<ExtractedSection[]> => {

  const buffer = await readFile(filePath);

  const parser = new PDFParse({
    data: buffer
  });

  try {

    const result = await parser.getText();

    return result.pages.map((page) => ({
      text: page.text,
      pageNumber: page.num
    }));

  } finally {
    await parser.destroy();
  }
};