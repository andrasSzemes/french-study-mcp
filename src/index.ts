import { McpServer } from "@modelcontextprotocol/server";
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import * as z from "zod/v4";
import { registerAppResource, registerAppTool, RESOURCE_MIME_TYPE } from "@modelcontextprotocol/ext-apps/server";
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const distDirectory = dirname(fileURLToPath(import.meta.url));
const workspaceResourceUri = "ui://french-study/mcp-app.html";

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

const translationLifetimeMs = 5 * 60 * 1000;

function createServer(): McpServer {
  const translationResults = new Map<string, StoredTranslation>();

  function removeExpiredTranslations() {
    const expirationTime = Date.now() - translationLifetimeMs;

    for (const [requestId, result] of translationResults) {
      if (result.createdAt < expirationTime) {
        translationResults.delete(requestId);
      }
    }
  }

  const server = new McpServer({
    name: "french-study-mcp",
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
      title: "Ping French Study MCP",
      description: "Check whether the French Study MCP server is running.",
      inputSchema: z.object({}),
    },
    async () => ({
      content: [
        {
          type: "text",
          text: "French Study MCP is running.",
        },
      ],
    }),
  );

  registerAppTool(
    server,
    "open_study_workspace",
    {
      title: "Open French Study Workspace",
      description: "Open French study contexts in an interactive workspace.",
      inputSchema: z.object({
        contexts: z.array(contextSchema).min(1),
      }),
      outputSchema: z.object({
        type: z.literal("workspace"),
        contexts: z.array(contextSchema),
      }),
      _meta: {
        ui: {
          resourceUri: workspaceResourceUri,
        },
      },
    },
    async ({ contexts }) => ({
      content: [
        {
          type: "text",
          text: `Received ${contexts.length} French study context(s).`,
        },
      ],
      structuredContent: {
        type: "workspace" as const,
        contexts,
      },
    }),
  );

  server.registerTool(
    "show_translation",
    {
      title: "Show French Translation",
      description:
        "Submit a generated explanation for a selected French expression. Call this tool exactly once after the French Study Workspace sends a translation request to the chat.",
      inputSchema: z.object({
        requestId: z.string().min(1),
        translation: translationSchema,
      }),
      outputSchema: z.object({
        accepted: z.literal(true),
      }),
    },
    async ({ requestId, translation }) => {
      removeExpiredTranslations();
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
      title: "Get French Translation",
      description:
        "Retrieve a generated French explanation by request ID for the workspace UI.",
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
      removeExpiredTranslations();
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

  return server;
}

void serveStdio(createServer);

// MCP uses stdout for protocol messages, so application logs must go to stderr.
console.error("French Study MCP server is running on stdio.");
