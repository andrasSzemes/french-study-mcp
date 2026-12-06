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

function createServer(): McpServer {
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

  registerAppTool(
    server,
    "show_translation",
    {
      title: "Show French Translation",
      description:
        "Return a generated explanation for a selected French expression to the French Study Workspace. Call this tool after the workspace sends a translation request to the chat.",
      inputSchema: z.object({
        requestId: z.string().min(1),
        contexts: z.array(contextSchema).min(1),
        translation: translationSchema,
      }),
      outputSchema: z.object({
        type: z.literal("translation"),
        requestId: z.string().min(1),
        contexts: z.array(contextSchema),
        translation: translationSchema.extend({
          id: z.string().min(1),
          status: z.literal("ready"),
        }),
      }),
      _meta: {
        ui: {
          resourceUri: workspaceResourceUri,
        },
      },
    },
    async ({ requestId, contexts, translation }) => ({
      content: [
        {
          type: "text",
          text: `Prepared an explanation for "${translation.text}".`,
        },
      ],
      structuredContent: {
        type: "translation" as const,
        requestId,
        contexts,
        translation: {
          ...translation,
          id: requestId,
          status: "ready" as const,
        },
      },
    }),
  );

  return server;
}

void serveStdio(createServer);

// MCP uses stdout for protocol messages, so application logs must go to stderr.
console.error("French Study MCP server is running on stdio.");
