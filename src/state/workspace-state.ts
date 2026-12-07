import type {
  CardSelection,
  FocusedContextRequest,
  StudyContext,
  TranslationExplanation,
  WorkspaceToolResult,
} from "../mcp-app.types.js";

export type WorkspaceState = {
  workspaceId: string | null;
  revision: number;
  contexts: StudyContext[];
  cardSelections: CardSelection[];
  translationExplanation: TranslationExplanation | null;
  focusedContextRequest: FocusedContextRequest | null;
  workspaceUpdateError: string | null;
};

export const initialWorkspaceState: WorkspaceState = {
  workspaceId: null,
  revision: 0,
  contexts: [],
  cardSelections: [],
  translationExplanation: null,
  focusedContextRequest: null,
  workspaceUpdateError: null,
};

export type WorkspaceAction =
  | { type: "workspace-opened"; workspace: WorkspaceToolResult }
  | {
      type: "workspace-updated";
      workspaceId: string;
      revision: number;
      contexts: StudyContext[];
    }
  | {
      type: "workspace-update-failed";
      workspaceId: string;
      message: string;
    }
  | {
      type: "next-batch-received";
      workspaceId: string;
      revision: number;
      contexts: StudyContext[];
    }
  | { type: "workspace-cleared"; workspaceId: string }
  | { type: "card-selection-added"; selection: CardSelection }
  | { type: "card-selection-removed"; selectionId: string }
  | {
      type: "translation-started";
      explanation: TranslationExplanation;
    }
  | {
      type: "translation-received";
      requestId: string;
      translation: TranslationExplanation;
    }
  | { type: "translation-failed"; requestId: string; message: string }
  | { type: "focused-context-started"; request: FocusedContextRequest }
  | {
      type: "focused-context-received";
      requestId: string;
      revision: number;
      contexts: StudyContext[];
    }
  | { type: "focused-context-failed"; requestId: string; message: string };

export type WorkspaceDispatch = (action: WorkspaceAction) => void;

function preserveContextState(
  state: WorkspaceState,
  contexts: StudyContext[],
): Pick<
  WorkspaceState,
  "contexts" | "cardSelections" | "translationExplanation" | "focusedContextRequest"
> {
  const contextsById = new Map(
    contexts.map((context) => [context.id, context]),
  );

  const cardSelections = state.cardSelections.filter((selection) => {
    const context = contextsById.get(selection.contextId);

    return (
      context?.text === selection.contextText &&
      context.text.slice(selection.start, selection.end) === selection.text
    );
  });

  const currentExplanation = state.translationExplanation;
  const explanationContext = currentExplanation
    ? contextsById.get(currentExplanation.contextId)
    : undefined;
  const translationExplanation =
    currentExplanation &&
    explanationContext &&
    explanationContext.text === currentExplanation.contextText &&
    explanationContext.text.slice(
      currentExplanation.start,
      currentExplanation.end,
    ) === currentExplanation.text
      ? currentExplanation
      : null;

  const activeFocusRequestId = state.focusedContextRequest?.id;
  const focusedContextRequest =
    activeFocusRequestId &&
    contexts.some((context) => context.focusRequestId === activeFocusRequestId)
      ? null
      : state.focusedContextRequest;

  return {
    contexts,
    cardSelections,
    translationExplanation,
    focusedContextRequest,
  };
}

export function workspaceReducer(
  state: WorkspaceState,
  action: WorkspaceAction,
): WorkspaceState {
  switch (action.type) {
    case "workspace-opened":
      return {
        ...initialWorkspaceState,
        workspaceId: action.workspace.workspaceId,
        revision: action.workspace.revision,
        contexts: action.workspace.contexts,
      };

    case "workspace-updated":
      if (
        state.workspaceId !== action.workspaceId ||
        action.revision <= state.revision
      ) {
        return state;
      }

      return {
        ...state,
        ...preserveContextState(state, action.contexts),
        revision: action.revision,
        workspaceUpdateError: null,
      };

    case "workspace-update-failed":
      return state.workspaceId === action.workspaceId
        ? {
            ...state,
            workspaceUpdateError: action.message,
          }
        : state;

    case "next-batch-received":
      if (
        state.workspaceId !== action.workspaceId ||
        action.revision < state.revision
      ) {
        return state;
      }

      return {
        ...state,
        revision: action.revision,
        contexts: action.contexts,
        cardSelections: [],
        translationExplanation: null,
        focusedContextRequest: null,
      };

    case "workspace-cleared":
      if (state.workspaceId !== action.workspaceId) {
        return state;
      }

      return {
        ...state,
        contexts: [],
        cardSelections: [],
        translationExplanation: null,
        focusedContextRequest: null,
      };

    case "card-selection-added": {
      const alreadyExists = state.cardSelections.some(
        (selection) => selection.id === action.selection.id,
      );
      const overlapsExistingSelection = state.cardSelections.some(
        (selection) =>
          selection.contextId === action.selection.contextId &&
          action.selection.start < selection.end &&
          action.selection.end > selection.start,
      );

      return alreadyExists || overlapsExistingSelection
        ? state
        : {
            ...state,
            cardSelections: [...state.cardSelections, action.selection],
          };
    }

    case "card-selection-removed":
      return {
        ...state,
        cardSelections: state.cardSelections.filter(
          (selection) => selection.id !== action.selectionId,
        ),
      };

    case "translation-started":
      return {
        ...state,
        translationExplanation: action.explanation,
      };

    case "translation-received": {
      const currentExplanation = state.translationExplanation;

      return currentExplanation?.id === action.requestId &&
        currentExplanation.contextText
        ? {
            ...state,
            translationExplanation: {
              ...action.translation,
              contextText: currentExplanation.contextText,
            },
          }
        : state;
    }

    case "translation-failed":
      return state.translationExplanation?.id === action.requestId
        ? {
            ...state,
            translationExplanation: {
              ...state.translationExplanation,
              status: "error",
              explanation: action.message,
            },
          }
        : state;

    case "focused-context-started":
      return {
        ...state,
        focusedContextRequest: action.request,
      };

    case "focused-context-received":
      if (state.focusedContextRequest?.id !== action.requestId) {
        return state;
      }

      if (action.revision < state.revision) {
        return {
          ...state,
          focusedContextRequest: null,
        };
      }

      return {
        ...state,
        ...preserveContextState(state, action.contexts),
        revision: action.revision,
        focusedContextRequest: null,
        workspaceUpdateError: null,
      };

    case "focused-context-failed":
      return state.focusedContextRequest?.id === action.requestId
        ? {
            ...state,
            focusedContextRequest: {
              ...state.focusedContextRequest,
              status: "error",
              error: action.message,
            },
          }
        : state;
  }
}
