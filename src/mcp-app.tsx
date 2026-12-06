import { StrictMode, useRef, useState, type MouseEvent as ReactMouseEvent, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { useApp } from "@modelcontextprotocol/ext-apps/react";
import {
  ContextCard,
  ContextList,
  ContextText,
  Highlight,
  ModeButton,
  ModeSelector,
  SelectionCount,
  SubmissionError,
  SubmissionPanel,
  SubmitButton,
  Workspace,
} from "./mcp-app.styles.js";

interface StudyContext {
  id: string;
  text: string;
}

interface CardSelection {
  id: string;
  contextId: string;
  text: string;
  start: number;
  end: number;
}

type HighlightMode = "translate" | "card";

function renderHighlightedText(
  text: string,
  selections: CardSelection[],
  onRemoveSelection: (selectionId: string) => void,
): ReactNode[] {
  const orderedSelections = [...selections].sort((first, second) => first.start - second.start);

  const parts: ReactNode[] = [];
  let cursor = 0;

  for (const selection of orderedSelections) {
    parts.push(text.slice(cursor, selection.start));

    parts.push(
      <Highlight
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
      </Highlight>,
    );

    cursor = selection.end;
  }

  parts.push(text.slice(cursor));

  return parts;
}

function StudyWorkspace() {
  const [contexts, setContexts] = useState<StudyContext[]>([]);
  const [highlightMode, setHighlightMode] = useState<HighlightMode>("translate");
  const [cardSelections, setCardSelections] = useState<CardSelection[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submissionError, setSubmissionError] = useState<string | null>(null);
  const workspaceId = useRef(crypto.randomUUID());
  const batchSequence = useRef(1);

  const { app, error } = useApp({
    appInfo: {
      name: "French Study Workspace",
      version: "0.1.0",
    },
    capabilities: {},
    onAppCreated: (createdApp) => {
      createdApp.ontoolresult = async (result) => {
        const structuredContent = result.structuredContent as { contexts?: StudyContext[] } | undefined;

        setContexts(structuredContent?.contexts ?? []);
        setCardSelections([]);
        setSubmissionError(null);
      };

      createdApp.onerror = console.error;
    },
  });

  function handleContextMouseUp(context: StudyContext, event: ReactMouseEvent<HTMLParagraphElement>) {
    if (highlightMode !== "card") {
      return;
    }

    const browserSelection = window.getSelection();

    if (!browserSelection || browserSelection.rangeCount === 0 || browserSelection.isCollapsed) {
      return;
    }

    const range = browserSelection.getRangeAt(0);
    const paragraph = event.currentTarget;

    if (!paragraph.contains(range.commonAncestorContainer)) {
      return;
    }

    const rawText = range.toString();
    const selectedText = rawText.trim();

    if (!selectedText) {
      return;
    }

    const prefixRange = range.cloneRange();
    prefixRange.selectNodeContents(paragraph);
    prefixRange.setEnd(range.startContainer, range.startOffset);

    const leadingWhitespace = rawText.length - rawText.trimStart().length;
    const start = prefixRange.toString().length + leadingWhitespace;
    const end = start + selectedText.length;
    const id = `${context.id}:${start}:${end}`;

    setCardSelections((currentSelections) => {
      const alreadyExists = currentSelections.some((selection) => selection.id === id);

      const overlapsExistingSelection = currentSelections.some(
        (selection) => selection.contextId === context.id && start < selection.end && end > selection.start,
      );

      if (alreadyExists || overlapsExistingSelection) {
        return currentSelections;
      }

      return [
        ...currentSelections,
        {
          id,
          contextId: context.id,
          text: selectedText,
          start,
          end,
        },
      ];
    });

    browserSelection.removeAllRanges();
  }

  function removeCardSelection(selectionId: string) {
    setCardSelections((currentSelections) =>
      currentSelections.filter((selection) => selection.id !== selectionId),
    );
  }

  async function submitCardSelections() {
    if (!app || cardSelections.length === 0 || isSubmitting) {
      return;
    }

    setIsSubmitting(true);
    setSubmissionError(null);

    const batchId = `${workspaceId.current}:${batchSequence.current}`;
    const selectedContexts = contexts
      .map((context) => ({
        id: context.id,
        text: context.text,
        selections: cardSelections
          .filter((selection) => selection.contextId === context.id)
          .map(({ text, start, end }) => ({ text, start, end })),
      }))
      .filter((context) => context.selections.length > 0);

    const message = [
      "Create a separate study card from every highlighted selection in this French study batch.",
      "Keep each full context with its selections. Treat the batchId as an idempotency key and do not create duplicates if the same batch is received again.",
      JSON.stringify(
        {
          batchId,
          contexts: selectedContexts,
        },
        null,
        2,
      ),
    ].join("\n\n");

    try {
      const result = await app.sendMessage({
        role: "user",
        content: [{ type: "text", text: message }],
      });

      if (result.isError) {
        throw new Error("The chat did not accept the card batch.");
      }

      batchSequence.current += 1;
      setCardSelections([]);
      setContexts([]);
    } catch (caughtError) {
      setSubmissionError(
        caughtError instanceof Error
          ? caughtError.message
          : "The card batch could not be sent. Please try again.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  if (error) {
    return <p>Could not connect to the MCP host: {error.message}</p>;
  }

  if (!app) {
    return <p>Connecting to the MCP host…</p>;
  }

  return (
    <Workspace>
      <h1>French Study Workspace</h1>

      <ModeSelector role="group" aria-label="Highlight mode">
        <ModeButton
          type="button"
          $active={highlightMode === "translate"}
          aria-pressed={highlightMode === "translate"}
          onClick={() => setHighlightMode("translate")}
        >
          Translate
        </ModeButton>

        <ModeButton
          type="button"
          $active={highlightMode === "card"}
          aria-pressed={highlightMode === "card"}
          onClick={() => setHighlightMode("card")}
        >
          Card creation
        </ModeButton>
      </ModeSelector>

      {contexts.length === 0 ? (
        <p>Waiting for French contexts…</p>
      ) : (
        <ContextList aria-label="French study contexts">
          {contexts.map((context) => (
            <ContextCard key={context.id} data-context-id={context.id}>
              <ContextText onMouseUp={(event) => handleContextMouseUp(context, event)}>
                {renderHighlightedText(
                  context.text,
                  cardSelections.filter((selection) => selection.contextId === context.id),
                  removeCardSelection,
                )}
              </ContextText>
            </ContextCard>
          ))}
        </ContextList>
      )}

      {highlightMode === "card" && contexts.length > 0 ? (
        <SubmissionPanel>
          <SelectionCount>
            {cardSelections.length} highlighted selection
            {cardSelections.length === 1 ? "" : "s"}
          </SelectionCount>

          <SubmitButton
            type="button"
            disabled={cardSelections.length === 0 || isSubmitting}
            onClick={() => void submitCardSelections()}
          >
            {isSubmitting
              ? "Sending card batch…"
              : "Create cards based on the highlighted contexts"}
          </SubmitButton>

          {submissionError ? (
            <SubmissionError role="alert">{submissionError}</SubmissionError>
          ) : null}
        </SubmissionPanel>
      ) : null}
    </Workspace>
  );
}

const rootElement = document.getElementById("root");

if (!rootElement) {
  throw new Error("React root element was not found.");
}

createRoot(rootElement).render(
  <StrictMode>
    <StudyWorkspace />
  </StrictMode>,
);
