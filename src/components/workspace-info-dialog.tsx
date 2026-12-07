import { useEffect, useRef } from "react";
import * as Styled from "../mcp-app.styles.js";

type WorkspaceInfoDialogProps = {
  open: boolean;
  onClose: () => void;
};

export function WorkspaceInfoDialog({
  open,
  onClose,
}: WorkspaceInfoDialogProps) {
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) {
      return;
    }

    closeButtonRef.current?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
    }

    window.addEventListener("keydown", handleKeyDown);

    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  return (
    <Styled.InfoDialogBackdrop
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <Styled.InfoDialog
        role="dialog"
        aria-modal="true"
        aria-labelledby="workspace-info-title"
      >
        <Styled.InfoDialogHeader>
          <Styled.InfoDialogTitle id="workspace-info-title">
            About this workspace
          </Styled.InfoDialogTitle>
          <Styled.InfoDialogCloseButton
            ref={closeButtonRef}
            type="button"
            aria-label="Close workspace information"
            onClick={onClose}
          >
            <svg aria-hidden="true" viewBox="0 0 24 24">
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </Styled.InfoDialogCloseButton>
        </Styled.InfoDialogHeader>

        <Styled.InfoDialogContent>
          <Styled.InfoDialogIntro>
            Ask the chat for vocabulary examples, then use this workspace to
            study them in context. Highlight any word or phrase to see an
            explanation, generate a more focused example, or turn it into a
            study card.
          </Styled.InfoDialogIntro>

          <Styled.InfoTip>
            Tip: connect the workflow to{" "}
            <Styled.InfoLink
              href="https://apps.ankiweb.net/"
              target="_blank"
              rel="noreferrer"
            >
              Anki
            </Styled.InfoLink>{" "}
            to review your selected cards with spaced repetition.
          </Styled.InfoTip>

          <Styled.InfoSectionTitle>How to use it</Styled.InfoSectionTitle>

          <Styled.InfoSteps>
            <li>
              <strong>Ask in the chat.</strong> Describe the vocabulary and
              contexts you want. For example: “I want to learn new B1-level
              French vocabulary about travel. Give me two example contexts for
              each expression, with enough clues to make the missing
              expression easy to guess.”
            </li>
            <li>
              <strong>Translate.</strong> Select any part of a context. A short
              explanation appears at the bottom of that card.
            </li>
            <li>
              <strong>New context.</strong> Select a word or expression to add
              a focused context beneath the current card. The new context gives
              enough clues to make the selected expression easy to guess when
              hidden.
              <em>
                Use this when something else on a card interests you, but the
                current context does not contain enough clues to recall it.
              </em>
            </li>
            <li>
              <strong>Select for cards.</strong> Select the part you want to
              hide on the study card. You can make several selections, even
              within one context; every selection becomes its own card.
            </li>
            <li>
              <strong>Create cards.</strong> Send the selected card material
              back to the chat, where it can be prepared for your study system.
            </li>
            <li>
              <strong>Next batch.</strong> Request new vocabulary contexts with
              a structure similar to the previous batch.
            </li>
          </Styled.InfoSteps>
        </Styled.InfoDialogContent>
      </Styled.InfoDialog>
    </Styled.InfoDialogBackdrop>
  );
}
