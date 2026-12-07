import assert from "node:assert/strict";
import test from "node:test";
import type {
  CardSelection,
  StudyContext,
} from "../src/mcp-app.types.js";
import {
  initialWorkspaceState,
  workspaceReducer,
  type WorkspaceState,
} from "../src/state/workspace-state.js";

const sourceContext: StudyContext = {
  id: "context-1",
  text: "Je pose le livre sur la table.",
};
const selectionStart = sourceContext.text.indexOf("table");
const selection: CardSelection = {
  id: `context-1:${selectionStart}:${selectionStart + "table".length}`,
  contextId: sourceContext.id,
  contextText: sourceContext.text,
  text: "table",
  start: selectionStart,
  end: selectionStart + "table".length,
};

test("workspace updates preserve still-valid context state", () => {
  let state = workspaceReducer(initialWorkspaceState, {
    type: "workspace-opened",
    workspace: {
      type: "workspace",
      workspaceId: "workspace-1",
      revision: 1,
      contexts: [sourceContext],
    },
  });

  state = workspaceReducer(state, {
    type: "card-selection-added",
    selection,
  });
  state = workspaceReducer(state, {
    type: "translation-started",
    explanation: {
      id: "translation-1",
      contextId: sourceContext.id,
      contextText: sourceContext.text,
      text: selection.text,
      start: selection.start,
      end: selection.end,
      status: "loading",
    },
  });
  state = workspaceReducer(state, {
    type: "focused-context-started",
    request: {
      id: "focus-1",
      sourceContextId: sourceContext.id,
      text: selection.text,
      start: selection.start,
      end: selection.end,
      status: "loading",
    },
  });

  const focusedContext: StudyContext = {
    id: "context-2",
    text: "table\n\nLa famille pose les assiettes sur la table avant le dîner.",
    origin: "focus",
    parentContextId: sourceContext.id,
    focusRequestId: "focus-1",
  };

  state = workspaceReducer(state, {
    type: "workspace-updated",
    workspaceId: "workspace-1",
    revision: 2,
    contexts: [sourceContext, focusedContext],
  });

  assert.equal(state.revision, 2);
  assert.equal(state.contexts.length, 2);
  assert.deepEqual(state.cardSelections, [selection]);
  assert.equal(state.translationExplanation?.id, "translation-1");
  assert.equal(state.focusedContextRequest, null);
});

test("next batch replaces shared context state at its server revision", () => {
  let state = workspaceReducer(initialWorkspaceState, {
    type: "workspace-opened",
    workspace: {
      type: "workspace",
      workspaceId: "workspace-1",
      revision: 1,
      contexts: [sourceContext],
    },
  });
  state = workspaceReducer(state, {
    type: "card-selection-added",
    selection,
  });

  const nextContext = { id: "context-next", text: "Un nouveau contexte." };
  state = workspaceReducer(state, {
    type: "next-batch-received",
    workspaceId: "workspace-1",
    revision: 2,
    contexts: [nextContext],
  });

  assert.equal(state.revision, 2);
  assert.deepEqual(state.contexts, [nextContext]);
  assert.deepEqual(state.cardSelections, []);
  assert.equal(state.translationExplanation, null);
});

test("an older focused-context result cannot regress a newer workspace", () => {
  const currentContext = { id: "current", text: "Current context." };
  let state: WorkspaceState = {
    ...initialWorkspaceState,
    workspaceId: "workspace-1",
    revision: 5,
    contexts: [currentContext],
  };

  state = workspaceReducer(state, {
    type: "focused-context-started",
    request: {
      id: "focus-old",
      sourceContextId: currentContext.id,
      text: "context",
      start: 8,
      end: 15,
      status: "loading",
    },
  });
  state = workspaceReducer(state, {
    type: "focused-context-received",
    requestId: "focus-old",
    revision: 4,
    contexts: [{ id: "stale", text: "Stale context." }],
  });

  assert.equal(state.revision, 5);
  assert.deepEqual(state.contexts, [currentContext]);
  assert.equal(state.focusedContextRequest, null);
});
