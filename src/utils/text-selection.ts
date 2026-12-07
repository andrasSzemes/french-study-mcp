import type { TextSelection } from "../mcp-app.types.js";

export function readTextSelection(
  paragraph: HTMLParagraphElement,
): TextSelection | null {
  const browserSelection = window.getSelection();

  if (
    !browserSelection ||
    browserSelection.rangeCount === 0 ||
    browserSelection.isCollapsed
  ) {
    return null;
  }

  const range = browserSelection.getRangeAt(0);

  if (!paragraph.contains(range.commonAncestorContainer)) {
    return null;
  }

  const rawText = range.toString();
  const selectedText = rawText.trim();

  if (!selectedText) {
    return null;
  }

  const prefixRange = range.cloneRange();
  prefixRange.selectNodeContents(paragraph);
  prefixRange.setEnd(range.startContainer, range.startOffset);

  const leadingWhitespace = rawText.length - rawText.trimStart().length;
  const start = prefixRange.toString().length + leadingWhitespace;

  browserSelection.removeAllRanges();

  return {
    text: selectedText,
    start,
    end: start + selectedText.length,
  };
}
