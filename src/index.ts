import { McpServer } from "@modelcontextprotocol/server";
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import * as z from "zod/v4";

const contextSchema = z.object({
  id: z.string().min(1),
  text: z.string().min(1),
});

function createServer(): McpServer {
  const server = new McpServer({
    name: "french-study-mcp",
    version: "0.1.0",
  });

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

  server.registerTool(
    "open_study_workspace",
    {
      title: "Open French Study Workspace",
      description: "Open French study contexts in an interactive workspace.",
      inputSchema: z.object({
        contexts: z.array(contextSchema).min(1),
      }),
      outputSchema: z.object({
        contexts: z.array(contextSchema),
      }),
    },
    async ({ contexts }) => ({
      content: [
        {
          type: "text",
          text: `Received ${contexts.length} French study context(s).`,
        },
      ],
      structuredContent: {
        contexts,
      },
    }),
  );

  return server;
}

void serveStdio(createServer);

// MCP uses stdout for protocol messages, so application logs must go to stderr.
console.error("French Study MCP server is running on stdio.");
