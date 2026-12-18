import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";
import type { ExtractedSection } from "./extractors/types";

export interface Chunk {
  chunkId: string;
  documentId: string;
  chunkIndex: number;
  text: string;
  pageNumber?: number;
  section?: string;
}

export const chunkSections = async (
  documentId: string,
  sections: ExtractedSection[],
  chunkSize: number = 1000,
  chunkOverlap: number = 200
): Promise<Chunk[]> => {

  if (
    !Number.isInteger(chunkSize) ||
    !Number.isInteger(chunkOverlap) ||
    chunkSize <= 0 ||
    chunkOverlap < 0 ||
    chunkOverlap >= chunkSize
  ) {
    throw new Error("Invalid chunk configuration");
  }

  const splitter = new RecursiveCharacterTextSplitter({
    chunkSize,
    chunkOverlap
  });

  const chunks: Chunk[] = [];

  let chunkIndex = 0;

  for (const section of sections) {

    const splitTexts = await splitter.splitText(
      section.text
    );

    for (const text of splitTexts) {

      chunks.push({
        chunkId: `${documentId}_${chunkIndex}`,
        documentId,
        chunkIndex,
        text,

        ...(section.pageNumber !== undefined
          ? { pageNumber: section.pageNumber }
          : {}),

        ...(section.section !== undefined
          ? { section: section.section }
          : {})
      });

      chunkIndex++;
    }
  }

  return chunks;
};