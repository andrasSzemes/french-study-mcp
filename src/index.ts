import { McpServer } from "@modelcontextprotocol/server";
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import * as z from "zod/v4";
import { registerAppResource, registerAppTool, RESOURCE_MIME_TYPE } from "@modelcontextprotocol/ext-apps/server";
import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const distDirectory = dirname(fileURLToPath(import.meta.url));
const workspaceResourceUri = "ui://vocabulary-study/mcp-app.html";

const contextSchema = z.object({
  id: z.string().min(1),
  text: z.string().min(1),
});

const translationSchema = z.object({
  contextId: z.string().min(1),
  text: z.string().min(1),
  start: z.number().int().nonnegative(),
  end: z.number().int().positive(),
  explanation: z.string().min(1),
});

type StoredTranslation = {
  createdAt: number;
  translation: z.infer<typeof translationSchema>;
};

type StoredNextBatch = {
  createdAt: number;
  contexts: z.infer<typeof contextSchema>[];
};

type StoredWorkspace = {
  lastAccessedAt: number;
  revision: number;
  contexts: z.infer<typeof contextSchema>[];
};

const resultLifetimeMs = 5 * 60 * 1000;
const workspaceLifetimeMs = 2 * 60 * 60 * 1000;

function createServer(): McpServer {
  const translationResults = new Map<string, StoredTranslation>();
  const nextBatchResults = new Map<string, StoredNextBatch>();
  const workspaces = new Map<string, StoredWorkspace>();

  function removeExpiredResults() {
    const expirationTime = Date.now() - resultLifetimeMs;

    for (const [requestId, result] of translationResults) {
      if (result.createdAt < expirationTime) {
        translationResults.delete(requestId);
      }
    }

    for (const [requestId, result] of nextBatchResults) {
      if (result.createdAt < expirationTime) {
        nextBatchResults.delete(requestId);
      }
    }
  }

  function removeExpiredWorkspaces() {
    const expirationTime = Date.now() - workspaceLifetimeMs;

    for (const [workspaceId, workspace] of workspaces) {
      if (workspace.lastAccessedAt < expirationTime) {
        workspaces.delete(workspaceId);
      }
    }
  }

  const server = new McpServer({
    name: "vocabulary-study-mcp",
    version: "0.1.0",
  });

  registerAppResource(
    server,
    workspaceResourceUri,
    workspaceResourceUri,
    {
      mimeType: RESOURCE_MIME_TYPE,
    },
    async () => {
      const html = await readFile(join(distDirectory, "mcp-app.html"), "utf8");

      return {
        contents: [
          {
            uri: workspaceResourceUri,
            mimeType: RESOURCE_MIME_TYPE,
            text: html,
          },
        ],
      };
    },
  );

  server.registerTool(
    "ping",
    {
      title: "Ping Vocabulary Study MCP",
      description: "Check whether the Vocabulary Study MCP server is running.",
      inputSchema: z.object({}),
    },
    async () => ({
      content: [
        {
          type: "text",
          text: "Vocabulary Study MCP is running.",
        },
      ],
    }),
  );

  registerAppTool(
    server,
    "open_study_workspace",
    {
      title: "Open Vocabulary Study Workspace",
      description: "Open target-language study contexts in an interactive workspace.",
      inputSchema: z.object({
        contexts: z.array(contextSchema).min(1),
      }),
      outputSchema: z.object({
        type: z.literal("workspace"),
        workspaceId: z.string().min(1),
        revision: z.number().int().positive(),
        contexts: z.array(contextSchema),
      }),
      _meta: {
        ui: {
          resourceUri: workspaceResourceUri,
        },
      },
    },
    async ({ contexts }) => {
      removeExpiredWorkspaces();

      const workspaceId = randomUUID();
      const revision = 1;

      workspaces.set(workspaceId, {
        lastAccessedAt: Date.now(),
        revision,
        contexts,
      });

      return {
        content: [
          {
            type: "text",
            text: `Opened Vocabulary Study Workspace ${workspaceId} with ${contexts.length} context(s). When the user asks in chat to change this open workspace, call update_study_workspace with this workspaceId instead of opening a new workspace.`,
          },
        ],
        structuredContent: {
          type: "workspace" as const,
          workspaceId,
          revision,
          contexts,
        },
      };
    },
  );

  server.registerTool(
    "update_study_workspace",
    {
      title: "Update Vocabulary Study Workspace",
      description:
        "Update an already open Vocabulary Study Workspace in place. Use this instead of open_study_workspace when the user asks in chat to change, replace, resize, or regenerate the content shown in an existing workspace. Use the workspaceId returned by the most recent open_study_workspace call.",
      inputSchema: z.object({
        workspaceId: z.string().min(1),
        contexts: z.array(contextSchema).min(1),
      }),
      outputSchema: z.discriminatedUnion("status", [
        z.object({
          status: z.literal("updated"),
          revision: z.number().int().positive(),
        }),
        z.object({
          status: z.literal("missing"),
        }),
      ]),
    },
    async ({ workspaceId, contexts }) => {
      removeExpiredWorkspaces();
      const workspace = workspaces.get(workspaceId);

      if (!workspace) {
        return {
          content: [
            {
              type: "text",
              text: "The requested workspace is no longer available. Open a new workspace before trying to update it.",
            },
          ],
          structuredContent: {
            status: "missing" as const,
          },
        };
      }

      const revision = workspace.revision + 1;

      workspaces.set(workspaceId, {
        lastAccessedAt: Date.now(),
        revision,
        contexts,
      });

      return {
        content: [
          {
            type: "text",
            text: `Updated workspace ${workspaceId} to revision ${revision} with ${contexts.length} context(s).`,
          },
        ],
        structuredContent: {
          status: "updated" as const,
          revision,
        },
      };
    },
  );

  server.registerTool(
    "get_workspace_update",
    {
      title: "Get Vocabulary Study Workspace Update",
      description:
        "Check for a newer version of an open Vocabulary Study Workspace for the workspace UI.",
      inputSchema: z.object({
        workspaceId: z.string().min(1),
        afterRevision: z.number().int().nonnegative(),
      }),
      outputSchema: z.discriminatedUnion("status", [
        z.object({
          status: z.literal("unchanged"),
        }),
        z.object({
          status: z.literal("updated"),
          revision: z.number().int().positive(),
          contexts: z.array(contextSchema).min(1),
        }),
        z.object({
          status: z.literal("missing"),
        }),
      ]),
      _meta: {
        ui: {
          visibility: ["app"],
        },
      },
    },
    async ({ workspaceId, afterRevision }) => {
      removeExpiredWorkspaces();
      const workspace = workspaces.get(workspaceId);

      if (!workspace) {
        return {
          content: [{ type: "text", text: "The workspace is no longer available." }],
          structuredContent: {
            status: "missing" as const,
          },
        };
      }

      workspace.lastAccessedAt = Date.now();

      if (workspace.revision <= afterRevision) {
        return {
          content: [{ type: "text", text: "The workspace has not changed." }],
          structuredContent: {
            status: "unchanged" as const,
          },
        };
      }

      return {
        content: [{ type: "text", text: "A workspace update is ready." }],
        structuredContent: {
          status: "updated" as const,
          revision: workspace.revision,
          contexts: workspace.contexts,
        },
      };
    },
  );

  server.registerTool(
    "show_translation",
    {
      title: "Show Translation",
      description:
        "Submit a generated explanation for a selected target-language expression. Call this tool exactly once after the Vocabulary Study Workspace sends a translation request to the chat.",
      inputSchema: z.object({
        requestId: z.string().min(1),
        translation: translationSchema,
      }),
      outputSchema: z.object({
        accepted: z.literal(true),
      }),
    },
    async ({ requestId, translation }) => {
      removeExpiredResults();
      translationResults.set(requestId, {
        createdAt: Date.now(),
        translation,
      });

      return {
        content: [
          {
            type: "text",
            text: `Stored an explanation for "${translation.text}".`,
          },
        ],
        structuredContent: {
          accepted: true as const,
        },
      };
    },
  );

  server.registerTool(
    "get_translation",
    {
      title: "Get Translation",
      description:
        "Retrieve a generated target-language explanation by request ID for the workspace UI.",
      inputSchema: z.object({
        requestId: z.string().min(1),
      }),
      outputSchema: z.discriminatedUnion("status", [
        z.object({
          status: z.literal("pending"),
        }),
        z.object({
          status: z.literal("ready"),
          translation: translationSchema.extend({
            id: z.string().min(1),
            status: z.literal("ready"),
          }),
        }),
      ]),
      _meta: {
        ui: {
          visibility: ["app"],
        },
      },
    },
    async ({ requestId }) => {
      removeExpiredResults();
      const result = translationResults.get(requestId);

      if (!result) {
        return {
          content: [{ type: "text", text: "Translation is still pending." }],
          structuredContent: {
            status: "pending" as const,
          },
        };
      }

      translationResults.delete(requestId);

      return {
        content: [{ type: "text", text: "Translation is ready." }],
        structuredContent: {
          status: "ready" as const,
          translation: {
            ...result.translation,
            id: requestId,
            status: "ready" as const,
          },
        },
      };
    },
  );

  server.registerTool(
    "show_next_batch",
    {
      title: "Show Next Vocabulary Study Batch",
      description:
        "Submit the next generated target-language study batch to the active Vocabulary Study Workspace. Call this tool exactly once after the workspace sends a next batch request to the chat.",
      inputSchema: z.object({
        requestId: z.string().min(1),
        contexts: z.array(contextSchema).min(1),
      }),
      outputSchema: z.object({
        accepted: z.literal(true),
      }),
    },
    async ({ requestId, contexts }) => {
      removeExpiredResults();
      nextBatchResults.set(requestId, {
        createdAt: Date.now(),
        contexts,
      });

      return {
        content: [
          {
            type: "text",
            text: `Stored the next batch with ${contexts.length} target-language study context(s).`,
          },
        ],
        structuredContent: {
          accepted: true as const,
        },
      };
    },
  );

  server.registerTool(
    "get_next_batch",
    {
      title: "Get Next Vocabulary Study Batch",
      description:
        "Retrieve a generated target-language study batch by request ID for the workspace UI.",
      inputSchema: z.object({
        requestId: z.string().min(1),
      }),
      outputSchema: z.discriminatedUnion("status", [
        z.object({
          status: z.literal("pending"),
        }),
        z.object({
          status: z.literal("ready"),
          contexts: z.array(contextSchema).min(1),
        }),
      ]),
      _meta: {
        ui: {
          visibility: ["app"],
        },
      },
    },
    async ({ requestId }) => {
      removeExpiredResults();
      const result = nextBatchResults.get(requestId);

      if (!result) {
        return {
          content: [{ type: "text", text: "The next batch is still pending." }],
          structuredContent: {
            status: "pending" as const,
          },
        };
      }

      nextBatchResults.delete(requestId);

      return {
        content: [{ type: "text", text: "The next batch is ready." }],
        structuredContent: {
          status: "ready" as const,
          contexts: result.contexts,
        },
      };
    },
  );

  return server;
}

void serveStdio(createServer);

// MCP uses stdout for protocol messages, so application logs must go to stderr.
console.error("Vocabulary Study MCP server is running on stdio.");
