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
  contexts: StudyContext[];
}

export type TranslationLookupResult =
  | {
      status: "pending";
    }
  | {
      status: "ready";
      translation: TranslationExplanation;
    };

export type HighlightMode = "translate" | "card";
