# Vocabulary Study MCP

> **Turn AI-generated target-language contexts into an interactive study workflow—explore examples, highlight exactly what you want to practise, and send your selections back to the conversation.**

![Vocabulary Study Workspace with the conversation blurred](docs/images/vocabulary-study-workspace-blurred.png)

## User perspective

Connect the MCP server URL to a compatible chat host. Once connected, the assistant can open an interactive UI next to the conversation where you can:

- view words and contexts in the language you are studying;
- switch between three highlighting modes;
- review, edit, or remove your highlights;
- return selected parts to the conversation as structured data.

### Highlighting modes

- **Translate:** highlight a word or expression to ask the chat for an explanation. The returned explanation appears in a bubble attached to the highlighted text.
- **New context:** highlight an expression to generate a new context directly below the source card. The generated card uses the selected expression as its first line and makes the expression strongly recoverable from the surrounding situation when hidden. Focused contexts do not increase the size of the next batch.
- **Select for cards:** collect every expression you want to turn into a separate card. Nothing is submitted while you are highlighting. When the selection is complete, press **Create cards** to send the entire batch to the chat. After a successful handoff, the workspace is cleared to prevent accidental duplicate submissions.

The chat can already handle this workflow entirely through written messages. The UI makes a repeated task faster and more comfortable by turning common interactions into visible selections and clicks.

---

## Developer perspective

The chat assistant is the orchestrator. It generates the language content, understands the learner's intent, and decides what to do with the result.

The MCP server is a small, focused communication layer. Its primary entry point is `open_study_workspace`, and it is responsible for:

- receiving structured words and contexts from the chat;
- serving the React interface;
- sending translation requests to the chat and displaying the returned explanations;
- inserting focused contexts generated from selected expressions;
- collecting card highlights locally until the learner submits them;
- returning the submitted card batch to the chat as structured data.

```text
Chat assistant → MCP workspace → React UI → requests or selections → Chat assistant
```

The MCP server does not generate language, manage learning progress, or integrate directly with a flashcard application.

## Decisions

- Anki is an important example workflow, but it is not the responsibility of this MCP tool. The chat can turn the returned selections into Anki cards, exercises, notes, or other outputs.
- The chat remains the orchestrator and performs the model work through the user's own ChatGPT usage. The MCP server does not make its own language-model API calls.
- Keeping the tool focused and mostly stateless makes deployment and scaling simpler.
- Returning general structured selections keeps the possible downstream uses diverse instead of coupling the tool to one integration.
- Translation requests are handled individually, while card-creation highlights are submitted together as one deliberate batch.
- The UI clears a card batch only after a successful handoff and identifies submissions so repeated clicks do not create duplicate work.
- The current goal is deliberately narrow: display an interactive React app beside the chat and let it exchange structured data with the conversation.

## Local development

Install the dependencies and build the server:

```bash
npm install
npm run build
```

### Test the server with MCP Inspector

Start the development workflow from the repository root:

```bash
npm run inspector
```

This command creates an initial production build, watches both the server and
the React UI for changes, and then launches MCP Inspector against the compiled
server. Under the hood, Inspector runs `node --watch dist/index.js`, so server
changes are rebuilt and restarted automatically. UI changes rebuild
`dist/mcp-app.html`; reopen the app tool in Inspector to load the latest UI.
The development script chooses free local ports automatically, so it can run
beside another Inspector instance.

In Inspector, select **Open Demo Vocabulary Study Workspace** to open the app
immediately with built-in sample contexts. This development-only app requires
no JSON input and is not registered by the normal production server.

For a one-off run without file watching, build first and launch Inspector
directly:

```bash
npm run build
npx @modelcontextprotocol/inspector node dist/index.js
```

The command prints a local URL similar to `http://127.0.0.1:6274/?MCP_INSPECTOR_API_TOKEN=...`. Open the URL printed for the current run; its token is temporary and should not be copied into documentation or committed to Git. In Inspector, the `ping` tool can be used to verify that the server starts and responds correctly.

### Register the local plugin with Codex

The repository includes `plugin.json`, `mcp.json`, and a local marketplace definition under `.agents/plugins/marketplace.json`. Register that marketplace with Codex using the absolute path to your checkout:

```bash
codex plugin marketplace add /absolute/path/to/french-study-mcp --json
```

This registration is required only once for a given checkout on a machine. For this checkout, the command is:

```bash
codex plugin marketplace add /path/french-study-mcp --json
```

If macOS reports `command not found: codex`, use the CLI bundled with the ChatGPT desktop app:

```bash
/Applications/ChatGPT.app/Contents/Resources/codex-cli/CodexCLI.app/Contents/MacOS/codex plugin marketplace add /path/french-study-mcp --json
```

Registering the marketplace makes the plugin discoverable but does not install or start its MCP server. Install the plugin separately:

```bash
codex plugin add vocabulary-study@vocabulary-study-local --json
```

If necessary, replace `codex` with the same bundled macOS CLI path shown above. A successful installation creates a cached copy under `~/.codex/plugins/cache/vocabulary-study-local/vocabulary-study/`.

Finally, quit the ChatGPT desktop app completely and reopen it so the plugin and its MCP tools are loaded. An existing chat may pick up the newly installed tools after the restart, so starting a new conversation is not always necessary.

When the server source changes, run `npm run build` and restart the desktop app. The marketplace does not need to be registered again.
