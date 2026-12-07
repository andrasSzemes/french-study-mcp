import { useEffect } from "react";
import type { App } from "@modelcontextprotocol/ext-apps/react";
import { clientConfig } from "../../config.js";
import type { WorkspaceUpdateLookupResult } from "../../mcp-app.types.js";
import type { WorkspaceDispatch } from "../../state/workspace-state.js";
import { sleep } from "../../utils/sleep.js";

type WorkspaceSyncOperationOptions = {
  app: App | null;
  workspaceId: string | null;
  revision: number;
  dispatch: WorkspaceDispatch;
};

export function useWorkspaceSyncOperation({
  app,
  workspaceId,
  revision,
  dispatch,
}: WorkspaceSyncOperationOptions) {
  useEffect(() => {
    if (!app || !workspaceId) {
      return;
    }

    const currentApp = app;
    const currentWorkspaceId = workspaceId;
    let cancelled = false;

    async function watchWorkspaceUpdates() {
      while (!cancelled) {
        await sleep(clientConfig.polling.workspaceUpdate.intervalMs);

        if (cancelled) {
          return;
        }

        try {
          const result = await currentApp.callServerTool({
            name: "get_workspace_update",
            arguments: {
              workspaceId: currentWorkspaceId,
              afterRevision: revision,
            },
          });

          if (result.isError) {
            throw new Error("The workspace update could not be retrieved.");
          }

          const structuredContent = result.structuredContent as
            | WorkspaceUpdateLookupResult
            | undefined;

          if (structuredContent?.status === "missing") {
            dispatch({
              type: "workspace-update-failed",
              workspaceId: currentWorkspaceId,
              message:
                "The workspace connection expired. Reopen the workspace to receive chat updates.",
            });
            return;
          }

          if (structuredContent?.status === "updated") {
            dispatch({
              type: "workspace-updated",
              workspaceId: currentWorkspaceId,
              revision: structuredContent.revision,
              contexts: structuredContent.contexts,
            });
          }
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
  }, [app, dispatch, revision, workspaceId]);
}
