import { McpServer } from "@modelcontextprotocol/server";
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import * as z from "zod/v4";
import { registerAppResource, registerAppTool, RESOURCE_MIME_TYPE } from "@modelcontextprotocol/ext-apps/server";
import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { serverConfig } from "./config.js";
import { demoContexts } from "./demo-contexts.js";

const distDirectory = dirname(fileURLToPath(import.meta.url));
const workspaceResourceUri = "ui://vocabulary-study/mcp-app.html";

const contextSchema = z.object({
  id: z.string().min(1),
  text: z.string().min(1),
  origin: z.enum(["batch", "focus"]).optional(),
  parentContextId: z.string().min(1).optional(),
  focusRequestId: z.string().min(1).optional(),
});

const translationSchema = z.object({
  contextId: z.string().min(1),
  text: z.string().min(1),
  start: z.number().int().nonnegative(),
  end: z.number().int().positive(),
  explanation: z.string().min(1),
});

const workspaceOutputSchema = z.object({
  type: z.literal("workspace"),
  workspaceId: z.string().min(1),
  revision: z.number().int().positive(),
  contexts: z.array(contextSchema),
});

type StoredTranslation = {
  createdAt: number;
  translation: z.infer<typeof translationSchema>;
};

type NextBatchResult =
  | {
      status: "ready";
      revision: number;
      contexts: z.infer<typeof contextSchema>[];
    }
  | {
      status: "error";
      message: string;
    };

type StoredNextBatch = {
  createdAt: number;
  result: NextBatchResult;
};

type FocusedContextResult =
  | {
      status: "ready";
      revision: number;
      insertedContextId: string;
      contexts: z.infer<typeof contextSchema>[];
    }
  | {
      status: "error";
      message: string;
    };

type StoredFocusedContext = {
  createdAt: number;
  result: FocusedContextResult;
};

type StoredWorkspace = {
  lastAccessedAt: number;
  revision: number;
  contexts: z.infer<typeof contextSchema>[];
};

function createServer(): McpServer {
  const translationResults = new Map<string, StoredTranslation>();
  const nextBatchResults = new Map<string, StoredNextBatch>();
  const focusedContextResults = new Map<string, StoredFocusedContext>();
  const workspaces = new Map<string, StoredWorkspace>();

  function removeExpiredResults() {
    const expirationTime =
      Date.now() - serverConfig.retention.resultLifetimeMs;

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

    for (const [requestId, result] of focusedContextResults) {
      if (result.createdAt < expirationTime) {
        focusedContextResults.delete(requestId);
      }
    }
  }

  function removeExpiredWorkspaces() {
    const expirationTime =
      Date.now() - serverConfig.retention.workspaceLifetimeMs;

    for (const [workspaceId, workspace] of workspaces) {
      if (workspace.lastAccessedAt < expirationTime) {
        workspaces.delete(workspaceId);
      }
    }
  }

  function openWorkspace(contexts: z.infer<typeof contextSchema>[]) {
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
          type: "text" as const,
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
      outputSchema: workspaceOutputSchema,
      _meta: {
        ui: {
          resourceUri: workspaceResourceUri,
        },
      },
    },
    async ({ contexts }) => openWorkspace(contexts),
  );

  if (process.env.VOCABULARY_STUDY_ENABLE_DEMO === "1") {
    registerAppTool(
      server,
      "open_demo_workspace",
      {
        title: "Open Demo Vocabulary Study Workspace",
        description:
          "Open the Vocabulary Study Workspace with built-in development examples.",
        inputSchema: z.object({}),
        outputSchema: workspaceOutputSchema,
        _meta: {
          ui: {
            resourceUri: workspaceResourceUri,
          },
        },
      },
      async () => openWorkspace(demoContexts),
    );
  }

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
    "add_focused_context",
    {
      title: "Add Focused Context",
      description:
        "Insert one generated target-language context directly after the source context in the active Vocabulary Study Workspace. Call this tool exactly once after the workspace requests a focused context.",
      inputSchema: z.object({
        requestId: z.string().min(1),
        workspaceId: z.string().min(1),
        sourceContextId: z.string().min(1),
        selectedText: z.string().trim().min(1),
        contextText: z.string().trim().min(1),
      }),
      outputSchema: z.discriminatedUnion("status", [
        z.object({
          status: z.literal("added"),
          revision: z.number().int().positive(),
          insertedContextId: z.string().min(1),
        }),
        z.object({
          status: z.literal("error"),
          message: z.string().min(1),
        }),
      ]),
    },
    async ({ requestId, workspaceId, sourceContextId, selectedText, contextText }) => {
      removeExpiredResults();
      removeExpiredWorkspaces();

      const existingResult = focusedContextResults.get(requestId)?.result;

      if (existingResult?.status === "ready") {
        return {
          content: [{ type: "text", text: "The focused context was already added." }],
          structuredContent: {
            status: "added" as const,
            revision: existingResult.revision,
            insertedContextId: existingResult.insertedContextId,
          },
        };
      }

      if (existingResult?.status === "error") {
        return {
          content: [{ type: "text", text: existingResult.message }],
          structuredContent: {
            status: "error" as const,
            message: existingResult.message,
          },
        };
      }

      const workspace = workspaces.get(workspaceId);
      const sourceIndex = workspace?.contexts.findIndex(
        (context) => context.id === sourceContextId,
      ) ?? -1;

      let validationError: string | null = null;

      if (!workspace) {
        validationError = "The requested workspace is no longer available.";
      } else if (sourceIndex < 0) {
        validationError = "The source context is no longer available.";
      } else {
        const [titleLine = "", ...remainingLines] = contextText.split(/\r?\n/);
        const body = remainingLines.join("\n");
        const bodyOccurrences = body.split(selectedText).length - 1;

        if (titleLine.trim() !== selectedText) {
          validationError = "The focused context must use the selected text as its first line.";
        } else if (bodyOccurrences !== 1) {
          validationError = "The focused context body must contain the selected text exactly once.";
        }
      }

      if (validationError || !workspace) {
        const message = validationError ?? "The focused context could not be added.";

        focusedContextResults.set(requestId, {
          createdAt: Date.now(),
          result: {
            status: "error",
            message,
          },
        });

        return {
          content: [{ type: "text", text: message }],
          structuredContent: {
            status: "error" as const,
            message,
          },
        };
      }

      let insertionIndex = sourceIndex + 1;

      while (
        insertionIndex < workspace.contexts.length &&
        workspace.contexts[insertionIndex]?.origin === "focus" &&
        workspace.contexts[insertionIndex]?.parentContextId === sourceContextId
      ) {
        insertionIndex += 1;
      }

      const insertedContextId = randomUUID();
      const focusedContext = {
        id: insertedContextId,
        text: contextText,
        origin: "focus" as const,
        parentContextId: sourceContextId,
        focusRequestId: requestId,
      };
      const contexts = [
        ...workspace.contexts.slice(0, insertionIndex),
        focusedContext,
        ...workspace.contexts.slice(insertionIndex),
      ];
      const revision = workspace.revision + 1;

      workspaces.set(workspaceId, {
        lastAccessedAt: Date.now(),
        revision,
        contexts,
      });

      focusedContextResults.set(requestId, {
        createdAt: Date.now(),
        result: {
          status: "ready",
          revision,
          insertedContextId,
          contexts,
        },
      });

      return {
        content: [
          {
            type: "text",
            text: `Added a focused context for "${selectedText}".`,
          },
        ],
        structuredContent: {
          status: "added" as const,
          revision,
          insertedContextId,
        },
      };
    },
  );

  server.registerTool(
    "get_focused_context_result",
    {
      title: "Get Focused Context Result",
      description: "Retrieve the result of a focused-context request for the workspace UI.",
      inputSchema: z.object({
        requestId: z.string().min(1),
      }),
      outputSchema: z.discriminatedUnion("status", [
        z.object({
          status: z.literal("pending"),
        }),
        z.object({
          status: z.literal("ready"),
          revision: z.number().int().positive(),
          insertedContextId: z.string().min(1),
          contexts: z.array(contextSchema).min(1),
        }),
        z.object({
          status: z.literal("error"),
          message: z.string().min(1),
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
      const result = focusedContextResults.get(requestId)?.result;

      if (!result) {
        return {
          content: [{ type: "text", text: "The focused context is still pending." }],
          structuredContent: {
            status: "pending" as const,
          },
        };
      }

      if (result.status === "error") {
        return {
          content: [{ type: "text", text: result.message }],
          structuredContent: {
            status: "error" as const,
            message: result.message,
          },
        };
      }

      return {
        content: [{ type: "text", text: "The focused context is ready." }],
        structuredContent: {
          status: "ready" as const,
          revision: result.revision,
          insertedContextId: result.insertedContextId,
          contexts: result.contexts,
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
        workspaceId: z.string().min(1),
        contexts: z.array(contextSchema).min(1),
      }),
      outputSchema: z.discriminatedUnion("status", [
        z.object({
          status: z.literal("accepted"),
          revision: z.number().int().positive(),
        }),
        z.object({
          status: z.literal("error"),
          message: z.string().min(1),
        }),
      ]),
    },
    async ({ requestId, workspaceId, contexts }) => {
      removeExpiredResults();
      removeExpiredWorkspaces();

      const existingResult = nextBatchResults.get(requestId)?.result;

      if (existingResult?.status === "ready") {
        return {
          content: [{ type: "text", text: "The next batch was already stored." }],
          structuredContent: {
            status: "accepted" as const,
            revision: existingResult.revision,
          },
        };
      }

      if (existingResult?.status === "error") {
        return {
          content: [{ type: "text", text: existingResult.message }],
          structuredContent: {
            status: "error" as const,
            message: existingResult.message,
          },
        };
      }

      const workspace = workspaces.get(workspaceId);

      if (!workspace) {
        const message = "The requested workspace is no longer available.";

        nextBatchResults.set(requestId, {
          createdAt: Date.now(),
          result: {
            status: "error",
            message,
          },
        });

        return {
          content: [{ type: "text", text: message }],
          structuredContent: {
            status: "error" as const,
            message,
          },
        };
      }

      const revision = workspace.revision + 1;

      workspaces.set(workspaceId, {
        lastAccessedAt: Date.now(),
        revision,
        contexts,
      });

      nextBatchResults.set(requestId, {
        createdAt: Date.now(),
        result: {
          status: "ready",
          revision,
          contexts,
        },
      });

      return {
        content: [
          {
            type: "text",
            text: `Stored the next batch with ${contexts.length} target-language study context(s).`,
          },
        ],
        structuredContent: {
          status: "accepted" as const,
          revision,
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
          revision: z.number().int().positive(),
          contexts: z.array(contextSchema).min(1),
        }),
        z.object({
          status: z.literal("error"),
          message: z.string().min(1),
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

      if (result.result.status === "error") {
        return {
          content: [{ type: "text", text: result.result.message }],
          structuredContent: {
            status: "error" as const,
            message: result.result.message,
          },
        };
      }

      return {
        content: [{ type: "text", text: "The next batch is ready." }],
        structuredContent: {
          status: "ready" as const,
          revision: result.result.revision,
          contexts: result.result.contexts,
        },
      };
    },
  );

  return server;
}

void serveStdio(createServer);

// MCP uses stdout for protocol messages, so application logs must go to stderr.
console.error("Vocabulary Study MCP server is running on stdio.");
