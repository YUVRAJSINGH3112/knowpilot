import {
  BaseMessage,
  ToolMessage
} from "@langchain/core/messages";

export interface Citation {
  documentName: string;
  pageNumber?: number;
  section?: string;
}

export const extractCitations = (
  messages: BaseMessage[]
): Citation[] => {

  const sources: Citation[] = [];

  for (const message of messages) {

    if (!(message instanceof ToolMessage)) {
      continue;
    }

    if (message.name !== "search_knowledge_base") {
      continue;
    }

    if (typeof message.content !== "string") {
      continue;
    }

    try {
      const data = JSON.parse(message.content);

      for (const result of data.results ?? []) {

        if (!result.filename) continue;

        if (
          typeof result.pageNumber !== "number" &&
          typeof result.section !== "string"
        ) continue;

        const source: Citation = {
          documentName: result.filename,
          ...(typeof result.pageNumber === "number"
            ? { pageNumber: result.pageNumber }
            : {}),
          ...(typeof result.section === "string"
            ? { section: result.section }
            : {})
        };

        const exists = sources.some(
          (item) =>
            item.documentName === source.documentName &&
            item.pageNumber === source.pageNumber &&
            item.section === source.section
        );

        if (!exists) {
          sources.push(source);
        }
      }

    } catch {
      continue;
    }
  }

  return sources;
};