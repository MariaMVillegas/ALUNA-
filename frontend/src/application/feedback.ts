export type FeedbackKind = "success" | "error" | "cancel" | "progress";

type FeedbackDetail = {
  kind: FeedbackKind;
  message: string;
  source?: HTMLElement;
};

export function getFeedbackSource() {
  if (typeof document === "undefined") return undefined;
  const activeElement = document.activeElement;
  return activeElement instanceof HTMLElement &&
    activeElement.matches("button, [role='button']")
    ? activeElement
    : undefined;
}

export function emitFeedback(
  kind: FeedbackKind,
  message: string,
  source?: HTMLElement,
) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent<FeedbackDetail>("aluna:feedback", {
      detail: { kind, message, source },
    }),
  );
}
