const message = "French Study MCP TypeScript project is running.";

// MCP uses stdout for protocol messages, so application logs must go to stderr.
process.stderr.write(`${message}\n`);
