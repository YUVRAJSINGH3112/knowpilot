import type { ExtractedSection } from "./extractors/types";

export const normalizeText = (text: string): string => {
  return text
    .normalize("NFC")
    .replace(/\r\n?/g, "\n")
    .replace(/\u0000/g, "")
    .replace(/[ \t]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
};

export const preprocessSections = (
  sections: ExtractedSection[]
): ExtractedSection[] => {

  return sections
    .map((section) => ({
      ...section,
      text: normalizeText(section.text)
    }))
    .filter((section) => section.text.length > 0);
};