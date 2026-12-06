import { McpServer } from "@modelcontextprotocol/server";
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import * as z from "zod/v4";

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

  return server;
}

void serveStdio(createServer);

// MCP uses stdout for protocol messages, so application logs must go to stderr.
console.error("French Study MCP server is running on stdio.");
