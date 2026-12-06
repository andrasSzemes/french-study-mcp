export interface StudyContext {
  id: string;
  text: string;
}

export interface TextSelection {
  text: string;
  start: number;
  end: number;
}

export interface CardSelection extends TextSelection {
  id: string;
  contextId: string;
}

export type TranslationStatus = "loading" | "ready" | "error";

export interface TranslationExplanation extends TextSelection {
  id: string;
  contextId: string;
  status: TranslationStatus;
  explanation?: string;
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
      contexts: StudyContext[];
    };

export type HighlightMode = "translate" | "card";
