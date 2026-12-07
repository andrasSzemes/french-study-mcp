export interface StudyContext {
  id: string;
  text: string;
  origin?: "batch" | "focus";
  parentContextId?: string;
  focusRequestId?: string;
}

export interface TextSelection {
  text: string;
  start: number;
  end: number;
}

export interface CardSelection extends TextSelection {
  id: string;
  contextId: string;
  contextText: string;
}

export type TranslationStatus = "loading" | "ready" | "error";

export interface TranslationExplanation extends TextSelection {
  id: string;
  contextId: string;
  contextText?: string;
  status: TranslationStatus;
  explanation?: string;
}

export type FocusedContextStatus = "loading" | "error";

export interface FocusedContextRequest extends TextSelection {
  id: string;
  sourceContextId: string;
  status: FocusedContextStatus;
  error?: string;
}

export interface WorkspaceToolResult {
  type: "workspace";
  workspaceId: string;
  revision: number;
  contexts: StudyContext[];
}

export type WorkspaceUpdateLookupResult =
  | {
      status: "unchanged";
    }
  | {
      status: "updated";
      revision: number;
      contexts: StudyContext[];
    }
  | {
      status: "missing";
    };

export type TranslationLookupResult =
  | {
      status: "pending";
    }
  | {
      status: "ready";
      translation: TranslationExplanation;
    };

export type NextBatchLookupResult =
  | {
      status: "pending";
    }
  | {
      status: "ready";
      revision: number;
      contexts: StudyContext[];
    }
  | {
      status: "error";
      message: string;
    };

export type FocusedContextLookupResult =
  | {
      status: "pending";
    }
  | {
      status: "ready";
      revision: number;
      insertedContextId: string;
      contexts: StudyContext[];
    }
  | {
      status: "error";
      message: string;
    };

export type HighlightMode = "translate" | "context" | "card";
