import { Fragment, StrictMode, useEffect, useRef, useState, type MouseEvent as ReactMouseEvent, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { useApp, useHostStyles } from "@modelcontextprotocol/ext-apps/react";
import * as Styled from "./mcp-app.styles.js";
import type {
  CardSelection,
  FocusedContextLookupResult,
  FocusedContextRequest,
  HighlightMode,
  NextBatchLookupResult,
  StudyContext,
  TextSelection,
  TranslationExplanation,
  TranslationLookupResult,
  WorkspaceUpdateLookupResult,
  WorkspaceToolResult,
} from "./mcp-app.types.js";

const translationPollIntervalMs = 500;
const translationPollAttempts = 60;
const nextBatchPollIntervalMs = 500;
const nextBatchPollAttempts = 60;
const focusedContextPollIntervalMs = 500;
const focusedContextPollAttempts = 60;
const workspaceUpdatePollIntervalMs = 1000;

function wait(milliseconds: number) {
  return new Promise<void>((resolve) => {
    window.setTimeout(resolve, milliseconds);
  });
}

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
  const [focusedContextRequest, setFocusedContextRequest] =
    useState<FocusedContextRequest | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isRequestingNextBatch, setIsRequestingNextBatch] = useState(false);
  const [submissionError, setSubmissionError] = useState<string | null>(null);
  const [nextBatchError, setNextBatchError] = useState<string | null>(null);
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string | null>(null);
  const [workspaceUpdateError, setWorkspaceUpdateError] = useState<string | null>(null);
  const cardBatchWorkspaceId = useRef(crypto.randomUUID());
  const workspaceRevision = useRef(0);
  const contextsRef = useRef<StudyContext[]>([]);
  const batchSequence = useRef(1);
  const activeTranslationRequestId = useRef<string | null>(null);
  const activeNextBatchRequestId = useRef<string | null>(null);
  const activeFocusedContextRequestId = useRef<string | null>(null);
  const isRequestingFocusedContext = focusedContextRequest?.status === "loading";

  function replaceWorkspaceContexts(
    nextContexts: StudyContext[],
    preserveContextState: boolean,
  ) {
    contextsRef.current = nextContexts;
    setContexts(nextContexts);

    if (!preserveContextState) {
      setCardSelections([]);
      setTranslationExplanation(null);
      return;
    }

    const contextsById = new Map(
      nextContexts.map((context) => [context.id, context]),
    );

    setCardSelections((currentSelections) =>
      currentSelections.filter((selection) => {
        const context = contextsById.get(selection.contextId);

        return (
          context?.text === selection.contextText &&
          context.text.slice(selection.start, selection.end) === selection.text
        );
      }),
    );

    setTranslationExplanation((currentExplanation) => {
      if (!currentExplanation) {
        return null;
      }

      const context = contextsById.get(currentExplanation.contextId);

      return context &&
        context.text === currentExplanation.contextText &&
        context.text.slice(currentExplanation.start, currentExplanation.end) ===
          currentExplanation.text
        ? currentExplanation
        : null;
    });

    const activeRequestId = activeFocusedContextRequestId.current;

    if (
      activeRequestId &&
      nextContexts.some((context) => context.focusRequestId === activeRequestId)
    ) {
      activeFocusedContextRequestId.current = null;
      setFocusedContextRequest(null);
    }
  }

  const { app, error } = useApp({
    appInfo: {
      name: "Vocabulary Study Workspace",
      version: "0.1.0",
    },
    capabilities: {},
    onAppCreated: (createdApp) => {
      createdApp.ontoolresult = async (result) => {
        const structuredContent = result.structuredContent as
          | WorkspaceToolResult
          | undefined;

        if (!structuredContent || structuredContent.type !== "workspace") {
          return;
        }

        activeTranslationRequestId.current = null;
        activeNextBatchRequestId.current = null;
        activeFocusedContextRequestId.current = null;
        workspaceRevision.current = structuredContent.revision;
        setActiveWorkspaceId(structuredContent.workspaceId);
        replaceWorkspaceContexts(structuredContent.contexts, false);
        setFocusedContextRequest(null);
        setSubmissionError(null);
        setNextBatchError(null);
        setWorkspaceUpdateError(null);
      };

      createdApp.onerror = console.error;
    },
  });

  useHostStyles(app, app?.getHostContext());

  useEffect(() => {
    if (!app || !activeWorkspaceId) {
      return;
    }

    const currentApp = app;
    let cancelled = false;

    async function watchWorkspaceUpdates() {
      while (!cancelled) {
        await wait(workspaceUpdatePollIntervalMs);

        if (cancelled) {
          return;
        }

        try {
          const result = await currentApp.callServerTool({
            name: "get_workspace_update",
            arguments: {
              workspaceId: activeWorkspaceId,
              afterRevision: workspaceRevision.current,
            },
          });

          if (result.isError) {
            throw new Error("The workspace update could not be retrieved.");
          }

          const structuredContent = result.structuredContent as
            | WorkspaceUpdateLookupResult
            | undefined;

          if (structuredContent?.status === "missing") {
            setWorkspaceUpdateError(
              "The workspace connection expired. Reopen the workspace to receive chat updates.",
            );
            return;
          }

          if (structuredContent?.status !== "updated") {
            continue;
          }

          workspaceRevision.current = structuredContent.revision;
          replaceWorkspaceContexts(structuredContent.contexts, true);
          setSubmissionError(null);
          setNextBatchError(null);
          setWorkspaceUpdateError(null);
        } catch (caughtError) {
          if (!cancelled) {
            console.error(caughtError);
          }
        }
      }
    }

    void watchWorkspaceUpdates();

    return () => {
      cancelled = true;
    };
  }, [app, activeWorkspaceId]);

  function handleContextMouseUp(context: StudyContext, event: ReactMouseEvent<HTMLParagraphElement>) {
    const textSelection = readTextSelection(event.currentTarget);

    if (!textSelection) {
      return;
    }

    if (highlightMode === "translate") {
      void requestTranslation(context, textSelection);
      return;
    }

    if (highlightMode === "context") {
      void requestFocusedContext(context, textSelection);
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
          contextText: context.text,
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
    const existingExplanation = translationExplanation;

    if (
      existingExplanation?.contextId === context.id &&
      existingExplanation.start === start &&
      existingExplanation.end === end &&
      existingExplanation.status !== "error"
    ) {
      return;
    }

    const requestId = crypto.randomUUID();

    const pendingExplanation: TranslationExplanation = {
      id: requestId,
      contextId: context.id,
      contextText: context.text,
      text,
      start,
      end,
      status: "loading",
    };

    activeTranslationRequestId.current = requestId;
    setTranslationExplanation(pendingExplanation);

    try {
      const modelContext = [
        "Explain the selected target-language expression in the learner's language as it is used in the supplied context.",
        "Use one or two short sentences and mention grammar only when it helps understanding.",
        "Do not reply with the explanation as ordinary chat prose. Call the Vocabulary Study MCP show_translation tool exactly once with the requestId unchanged, and place the generated explanation in translation.explanation.",
        JSON.stringify(
          {
            requestId,
            learnerLocale: hostLocale,
            contexts,
            translation: {
              contextId: context.id,
              context: context.text,
              text,
              start,
              end,
            },
          },
          null,
          2,
        ),
      ].join("\n\n");

      await app.updateModelContext({
        content: [{ type: "text", text: modelContext }],
      });

      const result = await app.sendMessage({
        role: "user",
        content: [{ type: "text", text: `Explain “${text}”.` }],
      });

      if (result.isError) {
        throw new Error("The chat did not accept the translation request.");
      }

      await waitForTranslation(requestId);
    } catch (caughtError) {
      setTranslationExplanation((currentExplanation) =>
        currentExplanation?.id === requestId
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

  async function waitForTranslation(requestId: string) {
    if (!app) {
      return;
    }

    for (let attempt = 0; attempt < translationPollAttempts; attempt += 1) {
      if (activeTranslationRequestId.current !== requestId) {
        return;
      }

      const result = await app.callServerTool({
        name: "get_translation",
        arguments: { requestId },
      });

      if (result.isError) {
        throw new Error("The translation result could not be retrieved.");
      }

      const structuredContent = result.structuredContent as
        | TranslationLookupResult
        | undefined;

      if (structuredContent?.status === "ready") {
        if (activeTranslationRequestId.current === requestId) {
          setTranslationExplanation((currentExplanation) =>
            currentExplanation?.id === requestId && currentExplanation.contextText
              ? {
                  ...structuredContent.translation,
                  contextText: currentExplanation.contextText,
                }
              : currentExplanation,
          );
        }
        return;
      }

      await wait(translationPollIntervalMs);
    }

    throw new Error("The translation request timed out. Please try again.");
  }

  async function requestFocusedContext(
    context: StudyContext,
    textSelection: TextSelection,
  ) {
    if (
      !app ||
      !activeWorkspaceId ||
      isRequestingFocusedContext ||
      isSubmitting ||
      isRequestingNextBatch
    ) {
      return;
    }

    const { text, start, end } = textSelection;
    const requestId = crypto.randomUUID();

    activeFocusedContextRequestId.current = requestId;
    setFocusedContextRequest({
      id: requestId,
      sourceContextId: context.id,
      text,
      start,
      end,
      status: "loading",
    });

    const modelContext = [
      "Generate exactly one new target-language study context focused on the selected expression.",
      "The first line must be the selected text exactly and unchanged. After a blank line, write either two or three natural connected sentences or a short dialogue in the target language.",
      "Use the selected text exactly once in the body. Make the surrounding situation specific enough that the selected text is strongly recoverable when hidden, without writing a definition or translation.",
      "Use a different situation from the source context.",
      "Do not reply with the context as ordinary chat prose. Call the Vocabulary Study MCP add_focused_context tool exactly once with requestId, workspaceId, sourceContextId, and selectedText unchanged, and place the complete generated card text in contextText.",
      JSON.stringify(
        {
          requestId,
          workspaceId: activeWorkspaceId,
          sourceContextId: context.id,
          selectedText: text,
          selection: {
            start,
            end,
          },
          sourceContext: context.text,
          currentContexts: contexts,
        },
        null,
        2,
      ),
    ].join("\n\n");

    try {
      await app.updateModelContext({
        content: [{ type: "text", text: modelContext }],
      });

      const result = await app.sendMessage({
        role: "user",
        content: [{ type: "text", text: `Create a focused context for “${text}”.` }],
      });

      if (result.isError) {
        throw new Error("The chat did not accept the focused-context request.");
      }

      await waitForFocusedContextResult(requestId);
    } catch (caughtError) {
      if (activeFocusedContextRequestId.current === requestId) {
        activeFocusedContextRequestId.current = null;
      }

      setFocusedContextRequest((currentRequest) =>
        currentRequest?.id === requestId
          ? {
              ...currentRequest,
              status: "error",
              error:
                caughtError instanceof Error
                  ? caughtError.message
                  : "The focused context could not be generated.",
            }
          : currentRequest,
      );
    }
  }

  async function waitForFocusedContextResult(requestId: string) {
    if (!app) {
      throw new Error("The workspace is not connected to the MCP host.");
    }

    for (let attempt = 0; attempt < focusedContextPollAttempts; attempt += 1) {
      if (activeFocusedContextRequestId.current !== requestId) {
        return;
      }

      const result = await app.callServerTool({
        name: "get_focused_context_result",
        arguments: { requestId },
      });

      if (result.isError) {
        throw new Error("The focused-context result could not be retrieved.");
      }

      const structuredContent = result.structuredContent as
        | FocusedContextLookupResult
        | undefined;

      if (structuredContent?.status === "error") {
        throw new Error(structuredContent.message);
      }

      if (structuredContent?.status === "ready") {
        workspaceRevision.current = structuredContent.revision;
        replaceWorkspaceContexts(structuredContent.contexts, true);
        activeFocusedContextRequestId.current = null;
        setFocusedContextRequest(null);
        setWorkspaceUpdateError(null);
        return;
      }

      await wait(focusedContextPollIntervalMs);
    }

    throw new Error("The focused-context request timed out. Please try again.");
  }

  function removeCardSelection(selectionId: string) {
    setCardSelections((currentSelections) =>
      currentSelections.filter((selection) => selection.id !== selectionId),
    );
  }

  async function requestNextBatch() {
    if (
      !app ||
      contexts.length === 0 ||
      isRequestingNextBatch ||
      isRequestingFocusedContext ||
      isSubmitting
    ) {
      return;
    }

    setIsRequestingNextBatch(true);
    setNextBatchError(null);

    const requestId = crypto.randomUUID();
    const baseContexts = contexts.filter((context) => context.origin !== "focus");
    const contextCount = baseContexts.length;
    activeNextBatchRequestId.current = requestId;

    const modelContext = [
      "Continue the vocabulary exercise with the next batch.",
      `Generate exactly ${contextCount} new target-language example contexts, matching the size of the current batch.`,
      "Preserve the exercise structure established in the chat, including the number of vocabulary items and the number of example sentences per item.",
      "Treat each context object as one visible card. Preserve the current cards' internal multiline formatting and grouping in the new batch.",
      "Do not repeat vocabulary items or sentences from the current batch.",
      "Do not reply with the contexts as ordinary chat prose. Call the Vocabulary Study MCP show_next_batch tool exactly once with the requestId unchanged and the new contexts.",
      JSON.stringify(
        {
          requestId,
          previousContextCount: contextCount,
          currentContexts: baseContexts,
        },
        null,
        2,
      ),
    ].join("\n\n");

    try {
      await app.updateModelContext({
        content: [{ type: "text", text: modelContext }],
      });

      const result = await app.sendMessage({
        role: "user",
        content: [{ type: "text", text: "Next batch." }],
      });

      if (result.isError) {
        throw new Error("The chat did not accept the next batch request.");
      }

      const nextContexts = await waitForNextBatch(requestId);

      if (nextContexts.length !== contextCount) {
        throw new Error(
          `The next batch returned ${nextContexts.length} contexts instead of ${contextCount}.`,
        );
      }

      activeTranslationRequestId.current = null;
      replaceWorkspaceContexts(nextContexts, false);
      setSubmissionError(null);
    } catch (caughtError) {
      setNextBatchError(
        caughtError instanceof Error
          ? caughtError.message
          : "The next batch could not be requested. Please try again.",
      );
    } finally {
      if (activeNextBatchRequestId.current === requestId) {
        activeNextBatchRequestId.current = null;
      }
      setIsRequestingNextBatch(false);
    }
  }

  async function waitForNextBatch(requestId: string): Promise<StudyContext[]> {
    if (!app) {
      throw new Error("The workspace is not connected to the MCP host.");
    }

    for (let attempt = 0; attempt < nextBatchPollAttempts; attempt += 1) {
      if (activeNextBatchRequestId.current !== requestId) {
        throw new Error("The next batch request was cancelled.");
      }

      const result = await app.callServerTool({
        name: "get_next_batch",
        arguments: { requestId },
      });

      if (result.isError) {
        throw new Error("The next batch result could not be retrieved.");
      }

      const structuredContent = result.structuredContent as
        | NextBatchLookupResult
        | undefined;

      if (structuredContent?.status === "ready") {
        return structuredContent.contexts;
      }

      await wait(nextBatchPollIntervalMs);
    }

    throw new Error("The next batch request timed out. Please try again.");
  }

  async function submitCardSelections() {
    if (
      !app ||
      cardSelections.length === 0 ||
      isSubmitting ||
      isRequestingNextBatch ||
      isRequestingFocusedContext
    ) {
      return;
    }

    setIsSubmitting(true);
    setSubmissionError(null);

    const batchId = `${cardBatchWorkspaceId.current}:${batchSequence.current}`;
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
      "Create a separate study card from every highlighted selection in this vocabulary study batch.",
      "Keep each full context with its selections. Treat the batchId as an idempotency key and do not create duplicates if the same batch is received again.",
      "If a context begins with a standalone expression label followed by a blank line, treat that first line as workspace-only guidance and omit it from the created study card.",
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
      activeTranslationRequestId.current = null;
      replaceWorkspaceContexts([], false);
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
      <Styled.WorkspaceTitle>Vocabulary Study Workspace</Styled.WorkspaceTitle>

      <Styled.ModeControl>
        <Styled.ModeControlRow>
          <Styled.ModeChoice>
            <Styled.ModeLabel id="highlight-mode-label">Highlight mode</Styled.ModeLabel>

            <Styled.ModeSelector role="group" aria-labelledby="highlight-mode-label">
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
                $active={highlightMode === "context"}
                aria-pressed={highlightMode === "context"}
                onClick={() => setHighlightMode("context")}
              >
                New context
              </Styled.ModeButton>

              <Styled.ModeButton
                type="button"
                $active={highlightMode === "card"}
                aria-pressed={highlightMode === "card"}
                onClick={() => setHighlightMode("card")}
              >
                Select for cards
              </Styled.ModeButton>
            </Styled.ModeSelector>
          </Styled.ModeChoice>

          {contexts.length > 0 ? (
            <Styled.NextBatchButton
              type="button"
              disabled={isRequestingNextBatch || isRequestingFocusedContext || isSubmitting}
              onClick={() => void requestNextBatch()}
            >
              <span>{isRequestingNextBatch ? "Requesting…" : "Next batch"}</span>
            </Styled.NextBatchButton>
          ) : null}

          {cardSelections.length > 0 ? (
            <Styled.SubmitButton
              type="button"
              disabled={isSubmitting || isRequestingNextBatch || isRequestingFocusedContext}
              onClick={() => void submitCardSelections()}
            >
              <span>{isSubmitting ? "Sending card batch…" : "Create cards"}</span>
            </Styled.SubmitButton>
          ) : null}
        </Styled.ModeControlRow>

        {submissionError ? (
          <Styled.SubmissionError role="alert">
            {submissionError}
          </Styled.SubmissionError>
        ) : null}

        {nextBatchError ? (
          <Styled.SubmissionError role="alert">
            {nextBatchError}
          </Styled.SubmissionError>
        ) : null}

        {workspaceUpdateError ? (
          <Styled.SubmissionError role="alert">
            {workspaceUpdateError}
          </Styled.SubmissionError>
        ) : null}
      </Styled.ModeControl>

      {contexts.length === 0 ? (
        <Styled.EmptyState>Waiting for study contexts…</Styled.EmptyState>
      ) : (
        <Styled.ContextList aria-label="Study contexts">
          {contexts.map((context) => (
            <Fragment key={context.id}>
              <Styled.ContextCard data-context-id={context.id}>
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

              {focusedContextRequest?.sourceContextId === context.id ? (
                <Styled.FocusedContextPlaceholder
                  role={focusedContextRequest.status === "error" ? "alert" : "status"}
                >
                  <Styled.FocusedContextTerm>
                    {focusedContextRequest.text}
                  </Styled.FocusedContextTerm>
                  <Styled.FocusedContextMessage>
                    {focusedContextRequest.status === "loading"
                      ? "Generating a focused context…"
                      : focusedContextRequest.error}
                  </Styled.FocusedContextMessage>
                </Styled.FocusedContextPlaceholder>
              ) : null}
            </Fragment>
          ))}
        </Styled.ContextList>
      )}

    </Styled.Workspace>
  );
}

const rootElement = document.getElementById("root");

if (!rootElement) {
  throw new Error("React root element was not found.");
}

createRoot(rootElement).render(
  <StrictMode>
    <Styled.GlobalStyle />
    <StudyWorkspace />
  </StrictMode>,
);
