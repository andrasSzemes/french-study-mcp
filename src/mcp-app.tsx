import {
  Fragment,
  StrictMode,
  useState,
  type MouseEvent as ReactMouseEvent,
} from "react";
import { createRoot } from "react-dom/client";
import { useApp, useHostStyles } from "@modelcontextprotocol/ext-apps/react";
import { HighlightedText } from "./components/highlighted-text.js";
import { WorkspaceInfoDialog } from "./components/workspace-info-dialog.js";
import { useForegroundOperationLock } from "./hooks/use-foreground-operation-lock.js";
import { useWorkspaceState } from "./hooks/use-workspace-state.js";
import * as Styled from "./mcp-app.styles.js";
import type {
  HighlightMode,
  StudyContext,
  WorkspaceToolResult,
} from "./mcp-app.types.js";
import { useWorkspaceSyncOperation } from "./operations/background/use-workspace-sync-operation.js";
import { useCardCreationOperation } from "./operations/foreground/use-card-creation-operation.js";
import { useFocusedContextOperation } from "./operations/foreground/use-focused-context-operation.js";
import { useNextBatchOperation } from "./operations/foreground/use-next-batch-operation.js";
import { useTranslationOperation } from "./operations/foreground/use-translation-operation.js";
import { readTextSelection } from "./utils/text-selection.js";

function StudyWorkspace() {
  const [highlightMode, setHighlightMode] =
    useState<HighlightMode>("translate");
  const [isInfoDialogOpen, setIsInfoDialogOpen] = useState(false);
  const { state, dispatch } = useWorkspaceState();
  const foregroundOperationLock = useForegroundOperationLock();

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

        foregroundOperationLock.reset();
        dispatch({
          type: "workspace-opened",
          workspace: structuredContent,
        });
      };

      createdApp.onerror = console.error;
    },
  });

  useHostStyles(app, app?.getHostContext());

  const translation = useTranslationOperation({
    app,
    contexts: state.contexts,
    explanation: state.translationExplanation,
    dispatch,
    operationLock: foregroundOperationLock,
  });
  const focusedContext = useFocusedContextOperation({
    app,
    workspaceId: state.workspaceId,
    contexts: state.contexts,
    dispatch,
    operationLock: foregroundOperationLock,
  });
  const nextBatch = useNextBatchOperation({
    app,
    workspaceId: state.workspaceId,
    contexts: state.contexts,
    dispatch,
    operationLock: foregroundOperationLock,
  });
  const cardCreation = useCardCreationOperation({
    app,
    workspaceId: state.workspaceId,
    contexts: state.contexts,
    cardSelections: state.cardSelections,
    dispatch,
    operationLock: foregroundOperationLock,
  });

  useWorkspaceSyncOperation({
    app,
    workspaceId: state.workspaceId,
    revision: state.revision,
    dispatch,
  });

  function handleContextMouseUp(
    context: StudyContext,
    event: ReactMouseEvent<HTMLParagraphElement>,
  ) {
    const textSelection = readTextSelection(event.currentTarget);

    if (!textSelection) {
      return;
    }

    if (highlightMode === "translate") {
      void translation.requestTranslation(context, textSelection);
      return;
    }

    if (highlightMode === "context") {
      void focusedContext.requestFocusedContext(context, textSelection);
      return;
    }

    dispatch({
      type: "card-selection-added",
      selection: {
        id: `${context.id}:${textSelection.start}:${textSelection.end}`,
        contextId: context.id,
        contextText: context.text,
        ...textSelection,
      },
    });
  }

  const isForegroundOperationActive =
    foregroundOperationLock.activeOperation !== null;

  if (error) {
    return <p>Could not connect to the MCP host: {error.message}</p>;
  }

  if (!app) {
    return <p>Connecting to the MCP host…</p>;
  }

  return (
    <Styled.Workspace>
      <Styled.WorkspaceHeader>
        <Styled.WorkspaceTitle>
          Vocabulary Study Workspace
        </Styled.WorkspaceTitle>

        <Styled.InfoButton
          type="button"
          aria-label="About this workspace"
          aria-haspopup="dialog"
          aria-expanded={isInfoDialogOpen}
          onClick={() => setIsInfoDialogOpen(true)}
        >
          <svg aria-hidden="true" viewBox="0 0 24 24">
            <circle cx="12" cy="12" r="9" />
            <path d="M12 10.75v6M12 7.25h.01" />
          </svg>
        </Styled.InfoButton>
      </Styled.WorkspaceHeader>

      <Styled.ModeControl>
        <Styled.ModeControlRow>
          <Styled.ModeChoice>
            <Styled.ModeLabel id="highlight-mode-label">
              Highlight mode
            </Styled.ModeLabel>

            <Styled.ModeSelector
              role="group"
              aria-labelledby="highlight-mode-label"
            >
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

          {state.contexts.length > 0 ? (
            <Styled.NextBatchButton
              type="button"
              disabled={isForegroundOperationActive}
              onClick={() => void nextBatch.requestNextBatch()}
            >
              <span>
                {nextBatch.isLoading ? "Requesting…" : "Next batch"}
              </span>
            </Styled.NextBatchButton>
          ) : null}

          {state.cardSelections.length > 0 ? (
            <Styled.SubmitButton
              type="button"
              disabled={isForegroundOperationActive}
              onClick={() => void cardCreation.submitCardSelections()}
            >
              <span>
                {cardCreation.isSubmitting
                  ? "Sending card batch…"
                  : "Create cards"}
              </span>
            </Styled.SubmitButton>
          ) : null}
        </Styled.ModeControlRow>

        {cardCreation.error ? (
          <Styled.SubmissionError role="alert">
            {cardCreation.error}
          </Styled.SubmissionError>
        ) : null}

        {nextBatch.error ? (
          <Styled.SubmissionError role="alert">
            {nextBatch.error}
          </Styled.SubmissionError>
        ) : null}

        {state.workspaceUpdateError ? (
          <Styled.SubmissionError role="alert">
            {state.workspaceUpdateError}
          </Styled.SubmissionError>
        ) : null}
      </Styled.ModeControl>

      {state.contexts.length === 0 ? (
        <Styled.EmptyState>Waiting for study contexts…</Styled.EmptyState>
      ) : (
        <Styled.ContextList aria-label="Study contexts">
          {state.contexts.map((context) => (
            <Fragment key={context.id}>
              <Styled.ContextCard data-context-id={context.id}>
                <Styled.ContextText
                  onMouseUp={(event) =>
                    handleContextMouseUp(context, event)
                  }
                >
                  <HighlightedText
                    text={context.text}
                    selections={state.cardSelections.filter(
                      (selection) => selection.contextId === context.id,
                    )}
                    onRemoveSelection={(selectionId) =>
                      dispatch({
                        type: "card-selection-removed",
                        selectionId,
                      })
                    }
                  />
                </Styled.ContextText>

                {state.translationExplanation?.contextId === context.id ? (
                  <Styled.TranslationBubble
                    key={state.translationExplanation.id}
                  >
                    <Styled.TranslationTerm>
                      {state.translationExplanation.text}
                    </Styled.TranslationTerm>
                    <Styled.TranslationMessage>
                      {state.translationExplanation.status === "loading"
                        ? "Generating an explanation…"
                        : state.translationExplanation.explanation}
                    </Styled.TranslationMessage>
                  </Styled.TranslationBubble>
                ) : null}
              </Styled.ContextCard>

              {state.focusedContextRequest?.sourceContextId === context.id ? (
                <Styled.FocusedContextPlaceholder
                  role={
                    state.focusedContextRequest.status === "error"
                      ? "alert"
                      : "status"
                  }
                >
                  <Styled.FocusedContextTerm>
                    {state.focusedContextRequest.text}
                  </Styled.FocusedContextTerm>
                  <Styled.FocusedContextMessage>
                    {state.focusedContextRequest.status === "loading"
                      ? "Generating a focused context…"
                      : state.focusedContextRequest.error}
                  </Styled.FocusedContextMessage>
                </Styled.FocusedContextPlaceholder>
              ) : null}
            </Fragment>
          ))}
        </Styled.ContextList>
      )}

      <WorkspaceInfoDialog
        open={isInfoDialogOpen}
        onClose={() => setIsInfoDialogOpen(false)}
      />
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
