import { styled } from "styled-components";

export const Workspace = styled.main`
  padding: 24px;
  color: #111827;
  font-family: system-ui, sans-serif;
`;

export const ModeSelector = styled.div`
  display: flex;
  gap: 8px;
  margin-bottom: 20px;
`;

export const ModeButton = styled.button<{ $active: boolean }>`
  padding: 8px 14px;
  border: 1px solid ${({ $active }) => ($active ? "#2563eb" : "#d1d5db")};
  border-radius: 8px;
  background-color: ${({ $active }) => ($active ? "#2563eb" : "#ffffff")};
  color: ${({ $active }) => ($active ? "#ffffff" : "#111827")};
  font: inherit;
  font-weight: 600;
  cursor: pointer;

  &:hover {
    background-color: ${({ $active }) => ($active ? "#1d4ed8" : "#f3f4f6")};
  }

  &:focus-visible {
    outline: 2px solid #60a5fa;
    outline-offset: 2px;
  }
`;

export const ContextList = styled.section`
  display: grid;
  gap: 12px;
`;

export const ContextCard = styled.article`
  padding: 16px;
  border: 1px solid #d1d5db;
  border-radius: 12px;
`;

export const ContextText = styled.p`
  margin: 0;
  line-height: 1.55;
`;

export const Highlight = styled.mark`
  padding: 0 2px;
  border-radius: 4px;
  background-color: #fde68a;
  color: inherit;
  cursor: pointer;
  transition: background-color 120ms ease;

  &:hover,
  &:focus-visible {
    background-color: #fca5a5;
    outline: none;
  }
`;
