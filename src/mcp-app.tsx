import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

function StudyWorkspace() {
  return (
    <main
      style={{
        fontFamily: "system-ui, sans-serif",
        padding: "24px",
      }}
    >
      <h1>French Study Workspace</h1>
      <p>Waiting for French contexts…</p>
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
