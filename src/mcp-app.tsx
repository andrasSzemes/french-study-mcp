import { StrictMode, useState, type CSSProperties } from "react";
import { createRoot } from "react-dom/client";
import { useApp } from "@modelcontextprotocol/ext-apps/react";

interface StudyContext {
  id: string;
  text: string;
}

type HighlightMode = "translate" | "card";

function getModeButtonStyle(isActive: boolean): CSSProperties {
  return {
    padding: "8px 14px",
    border: "1px solid",
    borderColor: isActive ? "#2563eb" : "#d1d5db",
    borderRadius: "8px",
    backgroundColor: isActive ? "#2563eb" : "#ffffff",
    color: isActive ? "#ffffff" : "#111827",
    fontWeight: 600,
    cursor: "pointer",
  };
}

function StudyWorkspace() {
  const [contexts, setContexts] = useState<StudyContext[]>([]);
  const [highlightMode, setHighlightMode] = useState<HighlightMode>("translate");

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

      <div
        role="group"
        aria-label="Highlight mode"
        style={{
          display: "flex",
          gap: "8px",
          marginBottom: "20px",
        }}
      >
        <button
          type="button"
          aria-pressed={highlightMode === "translate"}
          onClick={() => setHighlightMode("translate")}
          style={getModeButtonStyle(highlightMode === "translate")}
        >
          Translate
        </button>

        <button
          type="button"
          aria-pressed={highlightMode === "card"}
          onClick={() => setHighlightMode("card")}
          style={getModeButtonStyle(highlightMode === "card")}
        >
          Card creation
        </button>
      </div>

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
