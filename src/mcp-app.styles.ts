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
    --study-info-background: var(--color-background-tertiary, #f3f4f6);
    --study-info-text: var(--color-text-primary, #374151);
    --study-info-border: var(--color-border-secondary, #d1d5db);
    --study-highlight-background: #fef08a;
    --study-highlight-text: #422006;
    --study-highlight-remove-background: #fca5a5;
    --study-highlight-remove-text: #450a0a;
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
    --study-info-background: var(--color-background-tertiary, #2a2a2a);
    --study-info-text: var(--color-text-primary, #f3f4f6);
    --study-info-border: var(--color-border-secondary, #525866);
    --study-highlight-background: #fbbf24;
    --study-highlight-text: #1c1917;
    --study-highlight-remove-background: #ef4444;
    --study-highlight-remove-text: #ffffff;
    --study-danger-text: var(--color-text-danger, #fecaca);
    --study-accent: #204a80;
    --study-accent-hover: #285d99;
    --study-accent-focus: #60a5fa;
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
    height: 100%;
    overflow: hidden;
  }

  html {
    font-size: 15px;
  }

  body {
    margin: 0;
    background-color: var(--study-background);
    color: var(--study-text);
  }
`;

export const Workspace = styled.main`
  display: flex;
  flex-direction: column;
  height: 100%;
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

export const WorkspaceHeader = styled.header`
  position: relative;
  flex: none;
  margin: 0 0 24px;
`;

export const InfoButton = styled.button`
  position: absolute;
  top: 50%;
  right: 0;
  z-index: 20;
  display: grid;
  width: 36px;
  height: 36px;
  padding: 0;
  place-items: center;
  border: 1px solid var(--study-border);
  border-radius: 999px;
  background-color: var(--study-surface);
  color: var(--study-text-secondary);
  box-shadow: var(--study-shadow);
  cursor: pointer;
  transform: translateY(-50%);
  transition:
    background-color 140ms ease,
    color 140ms ease,
    transform 140ms ease;

  svg {
    width: 20px;
    height: 20px;
    fill: none;
    stroke: currentColor;
    stroke-linecap: round;
    stroke-linejoin: round;
    stroke-width: 1.8;
  }

  &:hover {
    background-color: var(--study-surface-hover);
    color: var(--study-text);
    transform: translateY(calc(-50% - 1px));
  }

  &:focus-visible {
    outline: 2px solid var(--study-accent-focus);
    outline-offset: 2px;
  }

`;

export const InfoDialogBackdrop = styled.div`
  position: fixed;
  z-index: 100;
  inset: 0;
  display: grid;
  padding: 24px;
  place-items: center;
  background-color: rgb(0 0 0 / 0.54);
  backdrop-filter: blur(3px);

  @media (max-width: 540px) {
    padding: 12px;
  }
`;

export const InfoDialog = styled.section`
  display: flex;
  flex-direction: column;
  width: min(100%, 620px);
  max-height: min(760px, calc(100vh - 48px));
  overflow: hidden;
  border: 1px solid var(--study-border);
  border-radius: 20px;
  background-color: var(--study-background);
  color: var(--study-text);
  box-shadow: 0 22px 65px rgb(0 0 0 / 0.28);

  @media (max-width: 540px) {
    max-height: calc(100vh - 24px);
    border-radius: 16px;
  }
`;

export const InfoDialogHeader = styled.header`
  display: flex;
  flex: none;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 20px 22px 16px;
  border-bottom: 1px solid var(--study-border);
`;

export const InfoDialogTitle = styled.h2`
  margin: 0;
  font-size: 1.25rem;
  font-weight: 650;
  letter-spacing: -0.02em;
`;

export const InfoDialogCloseButton = styled.button`
  display: grid;
  flex: none;
  width: 32px;
  height: 32px;
  padding: 0;
  place-items: center;
  border: 0;
  border-radius: 999px;
  background-color: transparent;
  color: var(--study-text-secondary);
  cursor: pointer;

  svg {
    width: 20px;
    height: 20px;
    fill: none;
    stroke: currentColor;
    stroke-linecap: round;
    stroke-width: 1.8;
  }

  &:hover {
    background-color: var(--study-surface-hover);
    color: var(--study-text);
  }

  &:focus-visible {
    outline: 2px solid var(--study-accent-focus);
    outline-offset: 2px;
  }
`;

export const InfoDialogContent = styled.div`
  min-height: 0;
  padding: 20px 22px 24px;
  overflow-y: auto;
`;

export const InfoDialogIntro = styled.p`
  margin: 0;
  line-height: 1.55;
`;

export const InfoTip = styled.p`
  margin: 16px 0 22px;
  padding: 12px 14px;
  border: 1px solid var(--study-info-border);
  border-radius: 12px;
  background-color: var(--study-info-background);
  color: var(--study-info-text);
  font-style: italic;
  line-height: 1.5;
`;

export const InfoLink = styled.a`
  color: var(--study-accent-focus);
  font-weight: 650;
  text-underline-offset: 2px;

  &:hover {
    color: var(--study-accent-hover);
  }

  &:focus-visible {
    border-radius: 2px;
    outline: 2px solid var(--study-accent-focus);
    outline-offset: 2px;
  }
`;

export const InfoSectionTitle = styled.h3`
  margin: 0 0 12px;
  font-size: 1rem;
  font-weight: 650;
`;

export const InfoSteps = styled.ol`
  display: grid;
  gap: 14px;
  margin: 0;
  padding-left: 1.35rem;

  li {
    padding-left: 4px;
    line-height: 1.55;
  }

  strong {
    font-weight: 650;
  }

  em {
    display: block;
    margin-top: 6px;
    color: var(--study-text-secondary);
  }
`;

export const WorkspaceTitle = styled.h1`
  margin: 0;
  color: var(--study-text);
  font-size: clamp(1.65rem, 4vw, 2.15rem);
  font-weight: 650;
  letter-spacing: -0.035em;
  line-height: 1.15;
  text-align: center;
`;

export const ModeControl = styled.div`
  display: grid;
  justify-items: center;
  gap: 8px;
  margin: 0 auto 24px;
`;

export const ModeControlRow = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
  align-items: end;
  column-gap: 12px;
  width: 100%;

  @media (max-width: 560px) {
    grid-template-columns: minmax(0, 0.8fr) minmax(0, 2.4fr) minmax(0, 0.8fr);
    column-gap: 4px;
  }
`;

export const ModeChoice = styled.div`
  grid-column: 2;
  grid-row: 1;
  display: grid;
  min-width: 0;
  max-width: 100%;
  justify-items: center;
  gap: 7px;

  @media (max-width: 560px) {
    width: 100%;
  }
`;

export const ModeLabel = styled.span`
  color: var(--study-text-secondary);
  font-size: 0.75rem;
  font-weight: 600;
  letter-spacing: 0.04em;
  line-height: 1;
  white-space: nowrap;
`;

export const ModeSelector = styled.div`
  display: flex;
  min-width: 0;
  max-width: 100%;
  width: fit-content;
  padding: 4px;
  gap: 4px;
  border: 1px solid var(--study-border);
  border-radius: 999px;
  background-color: var(--study-surface-hover);

  @media (max-width: 560px) {
    width: 100%;
    padding: 3px;
    gap: 2px;
  }
`;

export const ModeButton = styled.button<{ $active: boolean }>`
  min-width: 0;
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
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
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

  @media (max-width: 560px) {
    flex: 1 1 0;
    padding: 9px 8px;
  }
`;

export const ContextList = styled.section`
  display: grid;
  flex: 1;
  min-height: 0;
  align-content: start;
  gap: 14px;
  padding-right: 4px;
  overflow-x: hidden;
  overflow-y: auto;
  scrollbar-gutter: stable;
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
  white-space: pre-wrap;
  overflow-wrap: anywhere;
`;

export const EmptyState = styled.p`
  margin: 32px 0 0;
  color: var(--study-text-secondary);
  text-align: center;
`;

export const Highlight = styled.mark`
  padding: 1px 3px;
  border-radius: 4px;
  background-color: var(--study-highlight-background);
  color: var(--study-highlight-text);
  font-weight: 550;
  cursor: pointer;
  box-decoration-break: clone;
  transition:
    background-color 120ms ease,
    color 120ms ease;
  -webkit-box-decoration-break: clone;

  &:hover,
  &:focus-visible {
    background-color: var(--study-highlight-remove-background);
    color: var(--study-highlight-remove-text);
    outline: none;
  }
`;

const ArrowButton = styled.button`
  display: inline-flex;
  min-width: 0;
  max-width: 100%;
  align-items: center;
  justify-content: center;
  min-height: 43px;
  border: 0;
  background-color: var(--study-accent);
  color: var(--study-on-accent);
  font: inherit;
  font-size: 0.85rem;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
  filter: drop-shadow(var(--study-shadow));
  transition:
    background-color 140ms ease,
    transform 140ms ease;

  &:hover:not(:disabled) {
    background-color: var(--study-accent-hover);
    transform: translateY(-1px);
  }

  &:focus-visible {
    outline: none;
    box-shadow: inset 0 0 0 2px var(--study-accent-focus);
  }

  &:disabled {
    background-color: var(--study-disabled);
    cursor: not-allowed;
  }

  span {
    display: block;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
`;

export const NextBatchButton = styled(ArrowButton)`
  grid-column: 1;
  grid-row: 1;
  justify-self: end;
  padding: 9px 28px 9px 14px;
  border-radius: 999px 0 0 999px;
  clip-path: polygon(
    0 0,
    calc(100% - 20px) 0,
    100% 50%,
    calc(100% - 20px) 100%,
    0 100%
  );

  @media (max-width: 560px) {
    width: 100%;
    padding: 9px 22px 9px 8px;
  }
`;

export const SubmitButton = styled(ArrowButton)`
  grid-column: 3;
  grid-row: 1;
  justify-self: start;
  padding: 9px 28px 9px 14px;
  border-radius: 999px 0 0 999px;
  clip-path: polygon(
    0 0,
    calc(100% - 20px) 0,
    100% 50%,
    calc(100% - 20px) 100%,
    0 100%
  );

  @media (max-width: 560px) {
    width: 100%;
    padding: 9px 22px 9px 8px;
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

export const FocusedContextPlaceholder = styled(ContextCard)`
  border-style: dashed;
  background-color: var(--study-info-background);
  color: var(--study-info-text);
`;

export const FocusedContextTerm = styled.strong`
  display: block;
  margin-bottom: 8px;
`;

export const FocusedContextMessage = styled.p`
  margin: 0;
  color: var(--study-text-secondary);
  line-height: 1.45;
`;
