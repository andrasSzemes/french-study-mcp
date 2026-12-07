import type { ReactNode } from "react";
import * as Styled from "../mcp-app.styles.js";
import type { CardSelection } from "../mcp-app.types.js";

type HighlightedTextProps = {
  text: string;
  selections: CardSelection[];
  onRemoveSelection: (selectionId: string) => void;
};

export function HighlightedText({
  text,
  selections,
  onRemoveSelection,
}: HighlightedTextProps) {
  const orderedSelections = [...selections].sort(
    (first, second) => first.start - second.start,
  );

  const parts: ReactNode[] = [];
  let cursor = 0;

  for (const selection of orderedSelections) {
    parts.push(text.slice(cursor, selection.start));

    parts.push(
      <Styled.Highlight
        key={selection.id}
        role="button"
        tabIndex={0}
        title="Remove this card selection"
        aria-label={`Remove "${selection.text}" from card selections`}
        onClick={() => onRemoveSelection(selection.id)}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            onRemoveSelection(selection.id);
          }
        }}
      >
        {text.slice(selection.start, selection.end)}
      </Styled.Highlight>,
    );

    cursor = selection.end;
  }

  parts.push(text.slice(cursor));

  return <>{parts}</>;
}
