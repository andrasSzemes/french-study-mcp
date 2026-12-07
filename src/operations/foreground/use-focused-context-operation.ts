import { useRef } from "react";
import type { App } from "@modelcontextprotocol/ext-apps/react";
import { clientConfig } from "../../config.js";
import type { ForegroundOperationLock } from "../../hooks/use-foreground-operation-lock.js";
import type {
  FocusedContextLookupResult,
  StudyContext,
  TextSelection,
} from "../../mcp-app.types.js";
import type { WorkspaceDispatch } from "../../state/workspace-state.js";
import { sleep } from "../../utils/sleep.js";

type FocusedContextOperationOptions = {
  app: App | null;
  workspaceId: string | null;
  contexts: StudyContext[];
  dispatch: WorkspaceDispatch;
  operationLock: ForegroundOperationLock;
};

export function useFocusedContextOperation({
  app,
  workspaceId,
  contexts,
  dispatch,
  operationLock,
}: FocusedContextOperationOptions) {
  const activeRequestId = useRef<string | null>(null);

  async function waitForResult(requestId: string) {
    if (!app) {
      throw new Error("The workspace is not connected to the MCP host.");
    }

    for (
      let attempt = 0;
      attempt < clientConfig.polling.focusedContext.maxAttempts;
      attempt += 1
    ) {
      if (activeRequestId.current !== requestId) {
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
        dispatch({
          type: "focused-context-received",
          requestId,
          revision: structuredContent.revision,
          contexts: structuredContent.contexts,
        });
        return;
      }

      await sleep(clientConfig.polling.focusedContext.intervalMs);
    }

    throw new Error("The focused-context request timed out. Please try again.");
  }

  async function requestFocusedContext(
    context: StudyContext,
    textSelection: TextSelection,
  ) {
    if (!app || !workspaceId) {
      return;
    }

    const leaseId = operationLock.begin("focused-context");

    if (!leaseId) {
      return;
    }

    const { text, start, end } = textSelection;
    const requestId = crypto.randomUUID();
    activeRequestId.current = requestId;
    dispatch({
      type: "focused-context-started",
      request: {
        id: requestId,
        sourceContextId: context.id,
        text,
        start,
        end,
        status: "loading",
      },
    });

    try {
      const modelContext = [
        "Generate exactly one new target-language study context focused on the selected expression.",
        "The first line must be the selected text exactly and unchanged. After a blank line, write either two or three natural connected sentences or a short dialogue in the target language.",
        "Use the selected text exactly once in the body. Make the surrounding situation specific enough that the selected text is strongly recoverable when hidden, without writing a definition or translation.",
        "Use a different situation from the source context.",
        "Do not reply with the context as ordinary chat prose. Call the Vocabulary Study MCP add_focused_context tool exactly once with requestId, workspaceId, sourceContextId, and selectedText unchanged, and place the complete generated card text in contextText.",
        JSON.stringify(
          {
            requestId,
            workspaceId,
            sourceContextId: context.id,
            selectedText: text,
            selection: { start, end },
            sourceContext: context.text,
            currentContexts: contexts,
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
        content: [
          { type: "text", text: `Create a focused context for “${text}”.` },
        ],
      });

      if (result.isError) {
        throw new Error("The chat did not accept the focused-context request.");
      }

      await waitForResult(requestId);
    } catch (caughtError) {
      dispatch({
        type: "focused-context-failed",
        requestId,
        message:
          caughtError instanceof Error
            ? caughtError.message
            : "The focused context could not be generated.",
      });
    } finally {
      if (activeRequestId.current === requestId) {
        activeRequestId.current = null;
      }
      operationLock.finish(leaseId);
    }
  }

  return {
    requestFocusedContext,
  };
}
