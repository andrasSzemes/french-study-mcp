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

export interface TranslationToolResult {
  type: "translation";
  requestId: string;
  contexts: StudyContext[];
  translation: TranslationExplanation;
}

export type StudyToolResult = WorkspaceToolResult | TranslationToolResult;

export type HighlightMode = "translate" | "card";
