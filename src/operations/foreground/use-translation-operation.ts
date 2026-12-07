import { useRef } from "react";
import type { App } from "@modelcontextprotocol/ext-apps/react";
import { clientConfig } from "../../config.js";
import type { ForegroundOperationLock } from "../../hooks/use-foreground-operation-lock.js";
import type {
  StudyContext,
  TextSelection,
  TranslationExplanation,
  TranslationLookupResult,
} from "../../mcp-app.types.js";
import type { WorkspaceDispatch } from "../../state/workspace-state.js";
import { sleep } from "../../utils/sleep.js";

type TranslationOperationOptions = {
  app: App | null;
  contexts: StudyContext[];
  explanation: TranslationExplanation | null;
  dispatch: WorkspaceDispatch;
  operationLock: ForegroundOperationLock;
};

export function useTranslationOperation({
  app,
  contexts,
  explanation,
  dispatch,
  operationLock,
}: TranslationOperationOptions) {
  const activeRequestId = useRef<string | null>(null);

  async function waitForResult(requestId: string) {
    if (!app) {
      return;
    }

    for (
      let attempt = 0;
      attempt < clientConfig.polling.translation.maxAttempts;
      attempt += 1
    ) {
      if (activeRequestId.current !== requestId) {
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
        dispatch({
          type: "translation-received",
          requestId,
          translation: structuredContent.translation,
        });
        return;
      }

      await sleep(clientConfig.polling.translation.intervalMs);
    }

    throw new Error("The translation request timed out. Please try again.");
  }

  async function requestTranslation(
    context: StudyContext,
    textSelection: TextSelection,
  ) {
    if (!app) {
      return;
    }

    const { text, start, end } = textSelection;

    if (
      explanation?.contextId === context.id &&
      explanation.start === start &&
      explanation.end === end &&
      explanation.status !== "error"
    ) {
      return;
    }

    const leaseId = operationLock.begin("translation");

    if (!leaseId) {
      return;
    }

    const requestId = crypto.randomUUID();
    activeRequestId.current = requestId;
    dispatch({
      type: "translation-started",
      explanation: {
        id: requestId,
        contextId: context.id,
        contextText: context.text,
        text,
        start,
        end,
        status: "loading",
      },
    });

    try {
      const modelContext = [
        "Explain the selected target-language expression in the learner's language as it is used in the supplied context.",
        "Use one or two short sentences and mention grammar only when it helps understanding.",
        "Do not reply with the explanation as ordinary chat prose. Call the Vocabulary Study MCP show_translation tool exactly once with the requestId unchanged, and place the generated explanation in translation.explanation.",
        JSON.stringify(
          {
            requestId,
            learnerLocale: app.getHostContext()?.locale,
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

      await waitForResult(requestId);
    } catch (caughtError) {
      dispatch({
        type: "translation-failed",
        requestId,
        message:
          caughtError instanceof Error
            ? caughtError.message
            : "The explanation could not be generated.",
      });
    } finally {
      if (activeRequestId.current === requestId) {
        activeRequestId.current = null;
      }
      operationLock.finish(leaseId);
    }
  }

  return { requestTranslation };
}
