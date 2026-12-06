import { StrictMode, useRef, useState, type MouseEvent as ReactMouseEvent, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { useApp } from "@modelcontextprotocol/ext-apps/react";
import * as Styled from "./mcp-app.styles.js";
import type {
  CardSelection,
  HighlightMode,
  StudyContext,
  TextSelection,
  TranslationExplanation,
} from "./mcp-app.types.js";

function readTextSelection(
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

  return parts;
}

function StudyWorkspace() {
  const [contexts, setContexts] = useState<StudyContext[]>([]);
  const [highlightMode, setHighlightMode] = useState<HighlightMode>("translate");
  const [cardSelections, setCardSelections] = useState<CardSelection[]>([]);
  const [translationExplanation, setTranslationExplanation] =
    useState<TranslationExplanation | null>(null);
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
        setTranslationExplanation(null);
        setSubmissionError(null);
      };

      createdApp.onerror = console.error;
    },
  });

  function handleContextMouseUp(context: StudyContext, event: ReactMouseEvent<HTMLParagraphElement>) {
    const textSelection = readTextSelection(event.currentTarget);

    if (!textSelection) {
      return;
    }

    if (highlightMode === "translate") {
      void requestTranslation(context, textSelection);
      return;
    }

    const { text, start, end } = textSelection;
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
          text,
          start,
          end,
        },
      ];
    });
  }

  async function requestTranslation(
    context: StudyContext,
    textSelection: TextSelection,
  ) {
    if (!app) {
      return;
    }

    const { text, start, end } = textSelection;
    const hostLocale = app.getHostContext()?.locale;
    const id = `${context.id}:${start}:${end}`;
    const existingExplanation =
      translationExplanation?.id === id ? translationExplanation : null;

    if (
      existingExplanation?.status === "loading" ||
      existingExplanation?.status === "ready"
    ) {
      return;
    }

    const pendingExplanation: TranslationExplanation = {
      id,
      contextId: context.id,
      text,
      start,
      end,
      status: "loading",
    };

    setTranslationExplanation(pendingExplanation);

    if (!app.getHostCapabilities()?.sampling) {
      setTranslationExplanation((currentExplanation) =>
        currentExplanation?.id === id
          ? {
              ...currentExplanation,
              status: "error",
              explanation:
                "This host does not support direct language-model explanations.",
            }
          : currentExplanation,
      );
      return;
    }

    try {
      const result = await app.createSamplingMessage({
        systemPrompt: [
          "You are a concise French vocabulary tutor.",
          "Explain the selected expression in the learner's language as it is used in the supplied context.",
          hostLocale ? `The learner's host locale is ${hostLocale}.` : "",
          "Use plain text, one or two short sentences, and mention grammar only when it helps understanding.",
        ]
          .filter(Boolean)
          .join(" "),
        messages: [
          {
            role: "user",
            content: {
              type: "text",
              text: `French context: ${context.text}\nSelected expression: ${text}`,
            },
          },
        ],
        maxTokens: 180,
        temperature: 0.2,
      });

      if (result.content.type !== "text") {
        throw new Error("The model returned an unsupported explanation format.");
      }

      const explanationText = result.content.text;

      setTranslationExplanation((currentExplanation) =>
        currentExplanation?.id === id
          ? {
              ...currentExplanation,
              status: "ready",
              explanation: explanationText,
            }
          : currentExplanation,
      );
    } catch (caughtError) {
      setTranslationExplanation((currentExplanation) =>
        currentExplanation?.id === id
          ? {
              ...currentExplanation,
              status: "error",
              explanation:
                caughtError instanceof Error
                  ? caughtError.message
                  : "The explanation could not be generated.",
            }
          : currentExplanation,
      );
    }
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
      setTranslationExplanation(null);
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
    <Styled.Workspace>
      <h1>French Study Workspace</h1>

      <Styled.ModeSelector role="group" aria-label="Highlight mode">
        <Styled.ModeButton
          type="button"
          $active={highlightMode === "translate"}
          aria-pressed={highlightMode === "translate"}
          onClick={() => setHighlightMode("translate")}
        >
          Translate
        </Styled.ModeButton>

        <Styled.ModeButton
          type="button"
          $active={highlightMode === "card"}
          aria-pressed={highlightMode === "card"}
          onClick={() => setHighlightMode("card")}
        >
          Card creation
        </Styled.ModeButton>
      </Styled.ModeSelector>

      {contexts.length === 0 ? (
        <p>Waiting for French contexts…</p>
      ) : (
        <Styled.ContextList aria-label="French study contexts">
          {contexts.map((context) => (
            <Styled.ContextCard key={context.id} data-context-id={context.id}>
              <Styled.ContextText onMouseUp={(event) => handleContextMouseUp(context, event)}>
                {renderHighlightedText(
                  context.text,
                  cardSelections.filter((selection) => selection.contextId === context.id),
                  removeCardSelection,
                )}
              </Styled.ContextText>

              {translationExplanation?.contextId === context.id ? (
                <Styled.TranslationBubble key={translationExplanation.id}>
                  <Styled.TranslationTerm>
                    {translationExplanation.text}
                  </Styled.TranslationTerm>
                  <Styled.TranslationMessage>
                    {translationExplanation.status === "loading"
                      ? "Generating an explanation…"
                      : translationExplanation.explanation}
                  </Styled.TranslationMessage>
                </Styled.TranslationBubble>
              ) : null}
            </Styled.ContextCard>
          ))}
        </Styled.ContextList>
      )}

      {highlightMode === "card" && contexts.length > 0 ? (
        <Styled.SubmissionPanel>
          <Styled.SelectionCount>
            {cardSelections.length} highlighted selection
            {cardSelections.length === 1 ? "" : "s"}
          </Styled.SelectionCount>

          <Styled.SubmitButton
            type="button"
            disabled={cardSelections.length === 0 || isSubmitting}
            onClick={() => void submitCardSelections()}
          >
            {isSubmitting
              ? "Sending card batch…"
              : "Create cards based on the highlighted contexts"}
          </Styled.SubmitButton>

          {submissionError ? (
            <Styled.SubmissionError role="alert">
              {submissionError}
            </Styled.SubmissionError>
          ) : null}
        </Styled.SubmissionPanel>
      ) : null}
    </Styled.Workspace>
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
