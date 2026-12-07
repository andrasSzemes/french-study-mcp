import assert from "node:assert/strict";
import test from "node:test";
import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";
import type {
  FocusedContextLookupResult,
  NextBatchLookupResult,
  WorkspaceToolResult,
  WorkspaceUpdateLookupResult,
} from "../src/mcp-app.types.js";

test("next batch becomes the active workspace for focused contexts", async () => {
  const transport = new StdioClientTransport({
    command: "node",
    args: ["dist/index.js"],
    cwd: process.cwd(),
    stderr: "pipe",
  });
  const client = new Client(
    { name: "vocabulary-study-test", version: "1.0.0" },
    { capabilities: {} },
  );

  await client.connect(transport);

  try {
    const opened = await client.callTool({
      name: "open_study_workspace",
      arguments: {
        contexts: [
          {
            id: "old-context",
            text: "ancien\n\nUn ancien contexte.",
          },
        ],
      },
    });
    const workspace = opened.structuredContent as unknown as WorkspaceToolResult;

    const nextBatchSubmission = await client.callTool({
      name: "show_next_batch",
      arguments: {
        requestId: "next-batch-request",
        workspaceId: workspace.workspaceId,
        contexts: [
          {
            id: "new-context",
            text: "table\n\nJe pose le livre sur la table avant de dîner.",
          },
        ],
      },
    });

    assert.deepEqual(nextBatchSubmission.structuredContent, {
      status: "accepted",
      revision: 2,
    });

    const nextBatchResult = await client.callTool({
      name: "get_next_batch",
      arguments: { requestId: "next-batch-request" },
    });
    const nextBatch = nextBatchResult.structuredContent as unknown as NextBatchLookupResult;

    assert.equal(nextBatch.status, "ready");
    assert.equal(nextBatch.status === "ready" && nextBatch.revision, 2);

    const repeatedSubmission = await client.callTool({
      name: "show_next_batch",
      arguments: {
        requestId: "next-batch-request",
        workspaceId: workspace.workspaceId,
        contexts: [
          {
            id: "new-context",
            text: "table\n\nJe pose le livre sur la table avant de dîner.",
          },
        ],
      },
    });

    assert.deepEqual(repeatedSubmission.structuredContent, {
      status: "accepted",
      revision: 2,
    });

    const focusedSubmission = await client.callTool({
      name: "add_focused_context",
      arguments: {
        requestId: "focused-context-request",
        workspaceId: workspace.workspaceId,
        sourceContextId: "new-context",
        selectedText: "table",
        contextText:
          "table\n\nToute la famille s'assoit autour de la table pour le dîner.",
      },
    });
    const focusedSubmissionContent = focusedSubmission.structuredContent as unknown as {
      status: "added";
      revision: number;
      insertedContextId: string;
    };

    assert.equal(focusedSubmissionContent.status, "added");
    assert.equal(focusedSubmissionContent.revision, 3);
    assert.equal(typeof focusedSubmissionContent.insertedContextId, "string");
    assert.notEqual(focusedSubmissionContent.insertedContextId.length, 0);

    const focusedResult = await client.callTool({
      name: "get_focused_context_result",
      arguments: { requestId: "focused-context-request" },
    });
    const focused = focusedResult.structuredContent as unknown as FocusedContextLookupResult;

    assert.equal(focused.status, "ready");
    assert.equal(focused.status === "ready" && focused.revision, 3);

    const workspaceUpdateResult = await client.callTool({
      name: "get_workspace_update",
      arguments: {
        workspaceId: workspace.workspaceId,
        afterRevision: 1,
      },
    });
    const workspaceUpdate = workspaceUpdateResult.structuredContent as unknown as WorkspaceUpdateLookupResult;

    assert.equal(workspaceUpdate.status, "updated");
    assert.equal(workspaceUpdate.status === "updated" && workspaceUpdate.revision, 3);
    assert.equal(
      workspaceUpdate.status === "updated" && workspaceUpdate.contexts.length,
      2,
    );
  } finally {
    await client.close();
  }
});
