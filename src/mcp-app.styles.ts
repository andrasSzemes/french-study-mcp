import { createGlobalStyle, styled } from "styled-components";

export const GlobalStyle = createGlobalStyle`
  :root {
    color-scheme: light;
    --study-background: var(--color-background-primary, #ffffff);
    --study-surface: var(--color-background-secondary, #ffffff);
    --study-surface-hover: var(--color-background-tertiary, #f3f4f6);
    --study-text: var(--color-text-primary, #111827);
    --study-text-secondary: var(--color-text-secondary, #4b5563);
    --study-border: var(--color-border-primary, #d1d5db);
    --study-info-background: var(--color-background-info, #eff6ff);
    --study-info-text: var(--color-text-info, #1e3a8a);
    --study-info-border: var(--color-border-info, #93c5fd);
    --study-warning-background: var(--color-background-warning, #fde68a);
    --study-danger-background: var(--color-background-danger, #fca5a5);
    --study-danger-text: var(--color-text-danger, #b91c1c);
    --study-accent: #2563eb;
    --study-accent-hover: #1d4ed8;
    --study-accent-focus: #60a5fa;
    --study-on-accent: #ffffff;
    --study-disabled: var(--color-background-disabled, #9ca3af);
    --study-shadow: var(--shadow-sm, 0 1px 3px rgb(15 23 42 / 0.08));
  }

  :root[data-theme="dark"] {
    color-scheme: dark;
    --study-background: var(--color-background-primary, #171717);
    --study-surface: var(--color-background-secondary, #232323);
    --study-surface-hover: var(--color-background-tertiary, #303030);
    --study-text: var(--color-text-primary, #f3f4f6);
    --study-text-secondary: var(--color-text-secondary, #b6bbc5);
    --study-border: var(--color-border-primary, #525866);
    --study-info-background: var(--color-background-info, #172554);
    --study-info-text: var(--color-text-info, #dbeafe);
    --study-info-border: var(--color-border-info, #3b82f6);
    --study-warning-background: var(--color-background-warning, #854d0e);
    --study-danger-background: var(--color-background-danger, #7f1d1d);
    --study-danger-text: var(--color-text-danger, #fecaca);
    --study-accent: #3b82f6;
    --study-accent-hover: #2563eb;
    --study-accent-focus: #93c5fd;
    --study-disabled: var(--color-background-disabled, #525866);
    --study-shadow: var(--shadow-sm, 0 1px 2px rgb(0 0 0 / 0.24));
  }

  *,
  *::before,
  *::after {
    box-sizing: border-box;
  }

  html,
  body,
  #root {
    min-height: 100%;
  }

  body {
    margin: 0;
    background-color: var(--study-background);
    color: var(--study-text);
  }
`;

export const Workspace = styled.main`
  min-height: 100%;
  width: min(100%, 760px);
  margin: 0 auto;
  padding: 32px 24px 48px;
  background-color: var(--study-background);
  color: var(--study-text);
  font-family: var(--font-sans, system-ui, sans-serif);

  @media (max-width: 540px) {
    padding: 24px 14px 36px;
  }
`;

export const WorkspaceTitle = styled.h1`
  margin: 0 0 24px;
  color: var(--study-text);
  font-size: clamp(1.65rem, 4vw, 2.15rem);
  font-weight: 650;
  letter-spacing: -0.035em;
  line-height: 1.15;
  text-align: center;
`;

export const ModeSelector = styled.div`
  display: flex;
  width: fit-content;
  margin: 0 auto 24px;
  padding: 4px;
  gap: 4px;
  border: 1px solid var(--study-border);
  border-radius: 999px;
  background-color: var(--study-surface-hover);

  @media (max-width: 420px) {
    width: 100%;
  }
`;

export const ModeButton = styled.button<{ $active: boolean }>`
  padding: 9px 16px;
  border: 0;
  border-radius: 999px;
  background-color: ${({ $active }) =>
    $active ? "var(--study-accent)" : "transparent"};
  color: ${({ $active }) =>
    $active ? "var(--study-on-accent)" : "var(--study-text)"};
  font: inherit;
  font-size: 0.925rem;
  font-weight: 600;
  line-height: 1.25;
  cursor: pointer;
  transition:
    background-color 140ms ease,
    color 140ms ease,
    box-shadow 140ms ease;

  ${({ $active }) => ($active ? "box-shadow: var(--study-shadow);" : "")}

  &:hover {
    background-color: ${({ $active }) =>
      $active ? "var(--study-accent-hover)" : "var(--study-surface-hover)"};
  }

  &:focus-visible {
    outline: 2px solid var(--study-accent-focus);
    outline-offset: 2px;
  }

  @media (max-width: 420px) {
    flex: 1;
  }
`;

export const ContextList = styled.section`
  display: grid;
  gap: 14px;
`;

export const ContextCard = styled.article`
  padding: 18px 20px;
  border: 1px solid var(--study-border);
  border-radius: 16px;
  background-color: var(--study-surface);
  box-shadow: var(--study-shadow);
`;

export const ContextText = styled.p`
  margin: 0;
  font-size: 1rem;
  line-height: 1.6;
`;

export const EmptyState = styled.p`
  margin: 32px 0 0;
  color: var(--study-text-secondary);
  text-align: center;
`;

export const Highlight = styled.mark`
  padding: 0 2px;
  border-radius: 4px;
  background-color: var(--study-warning-background);
  color: var(--study-text);
  cursor: pointer;
  transition: background-color 120ms ease;

  &:hover,
  &:focus-visible {
    background-color: var(--study-danger-background);
    outline: none;
  }
`;

export const SubmissionPanel = styled.div`
  display: grid;
  gap: 10px;
  justify-items: center;
  margin-top: 24px;
  text-align: center;
`;

export const SelectionCount = styled.p`
  margin: 0;
  color: var(--study-text-secondary);
  font-size: 0.9rem;
`;

export const SubmitButton = styled.button`
  justify-self: center;
  padding: 10px 18px;
  border: 1px solid var(--study-accent);
  border-radius: 999px;
  background-color: var(--study-accent);
  color: var(--study-on-accent);
  font: inherit;
  font-size: 0.925rem;
  font-weight: 600;
  cursor: pointer;
  box-shadow: var(--study-shadow);
  transition:
    background-color 140ms ease,
    transform 140ms ease;

  &:hover:not(:disabled) {
    background-color: var(--study-accent-hover);
    transform: translateY(-1px);
  }

  &:focus-visible {
    outline: 2px solid var(--study-accent-focus);
    outline-offset: 2px;
  }

  &:disabled {
    border-color: var(--study-disabled);
    background-color: var(--study-disabled);
    cursor: not-allowed;
  }
`;

export const SubmissionError = styled.p`
  margin: 0;
  color: var(--study-danger-text);
  font-size: 0.9rem;
`;

export const TranslationBubble = styled.aside`
  margin-top: 14px;
  padding: 13px 15px;
  border: 1px solid var(--study-info-border);
  border-radius: 12px;
  background-color: var(--study-info-background);
  color: var(--study-info-text);
`;

export const TranslationTerm = styled.strong`
  display: block;
  margin-bottom: 4px;
`;

export const TranslationMessage = styled.p`
  margin: 0;
  color: inherit;
  line-height: 1.45;
`;
