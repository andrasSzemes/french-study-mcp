import { StrictMode, useState, type CSSProperties, type MouseEvent as ReactMouseEvent, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { useApp } from "@modelcontextprotocol/ext-apps/react";

interface StudyContext {
  id: string;
  text: string;
}

interface CardSelection {
  id: string;
  contextId: string;
  text: string;
  start: number;
  end: number;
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

function renderHighlightedText(text: string, selections: CardSelection[]): ReactNode[] {
  const orderedSelections = [...selections].sort((first, second) => first.start - second.start);

  const parts: ReactNode[] = [];
  let cursor = 0;

  for (const selection of orderedSelections) {
    parts.push(text.slice(cursor, selection.start));

    parts.push(
      <mark
        key={selection.id}
        style={{
          backgroundColor: "#fde68a",
          borderRadius: "4px",
          padding: "0 2px",
        }}
      >
        {text.slice(selection.start, selection.end)}
      </mark>,
    );

    cursor = selection.end;
  }

  parts.push(text.slice(cursor));

  return parts;
}

function StudyWorkspace() {
  const [contexts, setContexts] = useState<StudyContext[]>([]);
  const [highlightMode, setHighlightMode] = useState<HighlightMode>("translate");
  const [cardSelections, setCardSelections] = useState<CardSelection[]>([]);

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

  function handleContextMouseUp(context: StudyContext, event: ReactMouseEvent<HTMLParagraphElement>) {
    if (highlightMode !== "card") {
      return;
    }

    const browserSelection = window.getSelection();

    if (!browserSelection || browserSelection.rangeCount === 0 || browserSelection.isCollapsed) {
      return;
    }

    const range = browserSelection.getRangeAt(0);
    const paragraph = event.currentTarget;

    if (!paragraph.contains(range.commonAncestorContainer)) {
      return;
    }

    const rawText = range.toString();
    const selectedText = rawText.trim();

    if (!selectedText) {
      return;
    }

    const prefixRange = range.cloneRange();
    prefixRange.selectNodeContents(paragraph);
    prefixRange.setEnd(range.startContainer, range.startOffset);

    const leadingWhitespace = rawText.length - rawText.trimStart().length;
    const start = prefixRange.toString().length + leadingWhitespace;
    const end = start + selectedText.length;
    const id = `${context.id}:${start}:${end}`;

    setCardSelections((currentSelections) => {
      const alreadyExists = currentSelections.some((selection) => selection.id === id);

      const overlapsExistingSelection = currentSelections.some(
        (selection) => selection.contextId === context.id && start < selection.end && end > selection.start,
      );

      if (alreadyExists || overlapsExistingSelection) {
        return currentSelections;
      }

      return [
        ...currentSelections,
        {
          id,
          contextId: context.id,
          text: selectedText,
          start,
          end,
        },
      ];
    });

    browserSelection.removeAllRanges();
  }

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
              <p style={{ margin: 0 }} onMouseUp={(event) => handleContextMouseUp(context, event)}>
                {renderHighlightedText(
                  context.text,
                  cardSelections.filter((selection) => selection.contextId === context.id),
                )}
              </p>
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
