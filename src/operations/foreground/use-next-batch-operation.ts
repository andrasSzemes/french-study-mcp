import { useEffect, useRef, useState } from "react";
import type { App } from "@modelcontextprotocol/ext-apps/react";
import { clientConfig } from "../../config.js";
import type { ForegroundOperationLock } from "../../hooks/use-foreground-operation-lock.js";
import type {
  NextBatchLookupResult,
  StudyContext,
} from "../../mcp-app.types.js";
import type { WorkspaceDispatch } from "../../state/workspace-state.js";
import { sleep } from "../../utils/sleep.js";

type NextBatchOperationOptions = {
  app: App | null;
  workspaceId: string | null;
  contexts: StudyContext[];
  dispatch: WorkspaceDispatch;
  operationLock: ForegroundOperationLock;
};

export function useNextBatchOperation({
  app,
  workspaceId,
  contexts,
  dispatch,
  operationLock,
}: NextBatchOperationOptions) {
  const [error, setError] = useState<string | null>(null);
  const activeRequestId = useRef<string | null>(null);

  useEffect(() => {
    activeRequestId.current = null;
    setError(null);
  }, [workspaceId]);

  async function waitForResult(requestId: string) {
    if (!app) {
      throw new Error("The workspace is not connected to the MCP host.");
    }

    for (
      let attempt = 0;
      attempt < clientConfig.polling.nextBatch.maxAttempts;
      attempt += 1
    ) {
      if (activeRequestId.current !== requestId) {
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

      if (structuredContent?.status === "error") {
        throw new Error(structuredContent.message);
      }

      if (structuredContent?.status === "ready") {
        return structuredContent;
      }

      await sleep(clientConfig.polling.nextBatch.intervalMs);
    }

    throw new Error("The next batch request timed out. Please try again.");
  }

  async function requestNextBatch() {
    if (!app || !workspaceId || contexts.length === 0) {
      return;
    }

    const leaseId = operationLock.begin("next-batch");

    if (!leaseId) {
      return;
    }

    setError(null);
    const requestId = crypto.randomUUID();
    const baseContexts = contexts.filter((context) => context.origin !== "focus");
    const contextCount = baseContexts.length;
    activeRequestId.current = requestId;

    try {
      const modelContext = [
        "Continue the vocabulary exercise with the next batch.",
        `Generate exactly ${contextCount} new target-language example contexts, matching the size of the current batch.`,
        "Preserve the exercise structure established in the chat, including the number of vocabulary items and the number of example sentences per item.",
        "Treat each context object as one visible card. Preserve the current cards' internal multiline formatting and grouping in the new batch.",
        "Do not repeat vocabulary items or sentences from the current batch.",
        "Do not reply with the contexts as ordinary chat prose. Call the Vocabulary Study MCP show_next_batch tool exactly once with the requestId and workspaceId unchanged and the new contexts.",
        JSON.stringify(
          {
            requestId,
            workspaceId,
            previousContextCount: contextCount,
            currentContexts: baseContexts,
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
        content: [{ type: "text", text: "Next batch." }],
      });

      if (result.isError) {
        throw new Error("The chat did not accept the next batch request.");
      }

      const nextBatch = await waitForResult(requestId);

      if (nextBatch.contexts.length !== contextCount) {
        throw new Error(
          `The next batch returned ${nextBatch.contexts.length} contexts instead of ${contextCount}.`,
        );
      }

      dispatch({
        type: "next-batch-received",
        workspaceId,
        revision: nextBatch.revision,
        contexts: nextBatch.contexts,
      });
    } catch (caughtError) {
      if (activeRequestId.current === requestId) {
        setError(
          caughtError instanceof Error
            ? caughtError.message
            : "The next batch could not be requested. Please try again.",
        );
      }
    } finally {
      if (activeRequestId.current === requestId) {
        activeRequestId.current = null;
      }
      operationLock.finish(leaseId);
    }
  }

  return {
    error,
    isLoading: operationLock.activeOperation === "next-batch",
    requestNextBatch,
  };
}
