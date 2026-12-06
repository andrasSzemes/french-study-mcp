import { StrictMode, useState } from "react";
import { createRoot } from "react-dom/client";
import { useApp } from "@modelcontextprotocol/ext-apps/react";

interface StudyContext {
  id: string;
  text: string;
}

function StudyWorkspace() {
  const [contexts, setContexts] = useState<StudyContext[]>([]);

  const { app, error } = useApp({
    appInfo: {
      name: "French Study Workspace",
      version: "0.1.0",
    },
    capabilities: {},
    onAppCreated: (createdApp) => {
      createdApp.ontoolresult = async (result) => {
        const structuredContent = result.structuredContent as { contexts?: StudyContext[] } | undefined;

        setContexts(structuredContent?.contexts ?? []);
      };

      createdApp.onerror = console.error;
    },
  });

  if (error) {
    return <p>Could not connect to the MCP host: {error.message}</p>;
  }

  if (!app) {
    return <p>Connecting to the MCP host…</p>;
  }

  return (
    <main
      style={{
        fontFamily: "system-ui, sans-serif",
        padding: "24px",
      }}
    >
      <h1>French Study Workspace</h1>
      {contexts.length === 0 ? (
        <p>Waiting for French contexts…</p>
      ) : (
        <section
          aria-label="French study contexts"
          style={{
            display: "grid",
            gap: "12px",
          }}
        >
          {contexts.map((context) => (
            <article
              key={context.id}
              data-context-id={context.id}
              style={{
                border: "1px solid #d1d5db",
                borderRadius: "12px",
                padding: "16px",
              }}
            >
              <p style={{ margin: 0 }}>{context.text}</p>
            </article>
          ))}
        </section>
      )}
    </main>
  );
}

const rootElement = document.getElementById("root");

if (!rootElement) {
  throw new Error("React root element was not found.");
}

createRoot(rootElement).render(
  <StrictMode>
    <StudyWorkspace />
  </StrictMode>,
);
