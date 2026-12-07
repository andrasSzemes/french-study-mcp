import { useEffect, useRef, useState } from "react";
import type { App } from "@modelcontextprotocol/ext-apps/react";
import type { ForegroundOperationLock } from "../../hooks/use-foreground-operation-lock.js";
import type {
  CardSelection,
  StudyContext,
} from "../../mcp-app.types.js";
import type { WorkspaceDispatch } from "../../state/workspace-state.js";

type CardCreationOperationOptions = {
  app: App | null;
  workspaceId: string | null;
  contexts: StudyContext[];
  cardSelections: CardSelection[];
  dispatch: WorkspaceDispatch;
  operationLock: ForegroundOperationLock;
};

export function useCardCreationOperation({
  app,
  workspaceId,
  contexts,
  cardSelections,
  dispatch,
  operationLock,
}: CardCreationOperationOptions) {
  const [error, setError] = useState<string | null>(null);
  const cardBatchWorkspaceId = useRef(crypto.randomUUID());
  const batchSequence = useRef(1);
  const activeSubmissionId = useRef<string | null>(null);

  useEffect(() => {
    activeSubmissionId.current = null;
    setError(null);
  }, [workspaceId]);

  async function submitCardSelections() {
    if (!app || !workspaceId || cardSelections.length === 0) {
      return;
    }

    const leaseId = operationLock.begin("create-cards");

    if (!leaseId) {
      return;
    }

    setError(null);
    const submissionId = crypto.randomUUID();
    activeSubmissionId.current = submissionId;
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
      dispatch({ type: "workspace-cleared", workspaceId });
    } catch (caughtError) {
      if (activeSubmissionId.current === submissionId) {
        setError(
          caughtError instanceof Error
            ? caughtError.message
            : "The card batch could not be sent. Please try again.",
        );
      }
    } finally {
      if (activeSubmissionId.current === submissionId) {
        activeSubmissionId.current = null;
      }
      operationLock.finish(leaseId);
    }
  }

  return {
    error,
    isSubmitting: operationLock.activeOperation === "create-cards",
    submitCardSelections,
  };
}
