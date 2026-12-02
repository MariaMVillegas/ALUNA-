import type { FeedbackKind } from "../application/feedback";
import { translate } from "../i18n";

type FeedbackDetail = {
  kind: FeedbackKind;
  message: string;
  source?: HTMLElement;
};

const buttonSelector = "button, [role='button']";
const status = document.querySelector<HTMLElement>("#aluna-feedback-status");

let audio: AudioContext | undefined;
let activeControl: HTMLElement | null = null;
let soundSequence = 0;
let playing: OscillatorNode[] = [];
let lastProgressAt = 0;
let lastProgressControl: HTMLElement | null = null;

const signatures = {
  success: {
    notes: [
      { frequency: 660, start: 0, duration: 0.1 },
      { frequency: 990, start: 0.14, duration: 0.16 },
    ],
    wave: "sine" as OscillatorType,
    vibration: [35, 55, 35],
  },
  error: {
    notes: [
      { frequency: 240, start: 0, duration: 0.19 },
      { frequency: 170, start: 0.24, duration: 0.22 },
    ],
    wave: "triangle" as OscillatorType,
    vibration: [110, 60, 110],
  },
  cancel: {
    notes: [
      { frequency: 520, start: 0, duration: 0.12 },
      { frequency: 390, start: 0.14, duration: 0.12 },
    ],
    wave: "sine" as OscillatorType,
    vibration: [55],
  },
  progress: {
    notes: [0, 0.18, 0.36].map((start) => ({
      frequency: 600,
      start,
      duration: 0.06,
    })),
    wave: "sine" as OscillatorType,
    vibration: [20, 150, 20, 150, 20],
  },
};

function stopSound() {
  soundSequence++;
  for (const node of playing) {
    try {
      node.stop();
    } catch {
      /* already ended */
    }
  }
  playing = [];
}

async function unlockAudio() {
  const Constructor =
    window.AudioContext ||
    (window as Window & { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Constructor) return;
  try {
    audio ??= new Constructor();
    if (audio.state !== "running") await audio.resume();
  } catch (error) {
    console.warn("ALUNA: audio no disponible", error);
  }
}

async function playSound(kind: FeedbackKind) {
  stopSound();
  const sequence = soundSequence;
  try {
    await unlockAudio();
    if (sequence !== soundSequence || !audio || audio.state !== "running")
      return;
    const ctx = audio;
    const signature = signatures[kind];
    const start = ctx.currentTime + 0.015;
    for (const note of signature.notes) {
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      const at = start + note.start;
      oscillator.type = signature.wave;
      oscillator.frequency.setValueAtTime(note.frequency, at);
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(0.2, at + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, at + note.duration);
      oscillator.connect(gain).connect(ctx.destination);
      playing.push(oscillator);
      oscillator.onended = () => {
        playing = playing.filter((node) => node !== oscillator);
        oscillator.disconnect();
        gain.disconnect();
      };
      oscillator.start(at);
      oscillator.stop(at + note.duration + 0.01);
    }
  } catch (error) {
    console.warn("No se pudo reproducir la señal sonora multimodal.", error);
  }
}

function playVibration(kind: FeedbackKind) {
  if (typeof navigator.vibrate !== "function") return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  try {
    navigator.vibrate(signatures[kind].vibration);
  } catch (error) {
    console.warn("No se pudo reproducir la señal háptica multimodal.", error);
  }
}

function clearPreviousButtonStates() {
  document.querySelectorAll<HTMLElement>("[data-feedback]").forEach((el) => {
    delete el.dataset.feedback;
  });
}

function announce(kind: FeedbackKind, message: string) {
  if (!status) return;
  const labels: Record<FeedbackKind, string> = {
    success: "Éxito",
    error: "Error",
    cancel: "Cancelación",
    progress: "En progreso",
  };
  status.hidden = false;
  status.dataset.kind = kind;
  status.textContent = `${labels[kind]}: ${message}`;

  clearPreviousButtonStates();
  if (activeControl?.isConnected) {
    activeControl.dataset.feedback = kind;
  }

  void playSound(kind);
  playVibration(kind);
}

function emit(detail: FeedbackDetail) {
  if (detail.kind === "progress") {
    const now = performance.now();
    if (
      lastProgressControl === activeControl &&
      now - lastProgressAt < 120
    ) {
      if (activeControl?.isConnected) {
        activeControl.dataset.feedback = detail.kind;
      }
      return;
    }
    lastProgressAt = now;
    lastProgressControl = activeControl;
  }
  announce(detail.kind, detail.message);
  if (detail.kind !== "progress") {
    activeControl = null;
    lastProgressControl = null;
  }
}

function buttonLabel(button: HTMLElement) {
  return (
    button.getAttribute("aria-label") ||
    button.getAttribute("data-feedback-message") ||
    button.textContent?.replace(/\s+/g, " ").trim() ||
    "Acción"
  );
}

document.addEventListener(
  "click",
  (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const button = target.closest<HTMLElement>(buttonSelector);
    if (
      !button ||
      button.getAttribute("aria-disabled") === "true" ||
      (button instanceof HTMLButtonElement && button.disabled)
    ) {
      return;
    }
    activeControl = button;
    void unlockAudio();

    const explicitAction = button.dataset.feedbackAction as
      | FeedbackKind
      | undefined;

    if (explicitAction) {
      emit({
        kind: explicitAction,
        message:
          button.dataset.feedbackMessage ||
          (explicitAction === "progress"
            ? `Procesando: ${buttonLabel(button)}.`
            : `Acción: ${buttonLabel(button)}.`),
      });
      return;
    }

    const normalizedLabel = buttonLabel(button).toLocaleLowerCase("es");
    const cancellation = ["Cancelar", "Cerrar", "Volver", "Descartar", "No"];
    if (cancellation.some((label) =>
      normalizedLabel === label.toLocaleLowerCase("es") ||
      normalizedLabel === translate(label, "qu").toLocaleLowerCase("qu"),
    )) {
      emit({ kind: "cancel", message: `${buttonLabel(button)}.` });
      return;
    }
  },
  true,
);

document.addEventListener(
  "submit",
  (event) => {
    const form = event.target;
    if (!(form instanceof HTMLFormElement)) return;
    const submitter = (event as SubmitEvent).submitter;
    if (submitter instanceof HTMLElement) activeControl = submitter;
    void unlockAudio();
  },
  true,
);

document.addEventListener(
  "invalid",
  (event) => {
    const field = event.target;
    if (
      !(
        field instanceof HTMLInputElement ||
        field instanceof HTMLSelectElement ||
        field instanceof HTMLTextAreaElement
      )
    ) {
      return;
    }
    emit({
      kind: "error",
      message: field.validationMessage || "Revisa los campos obligatorios.",
    });
  },
  true,
);

window.addEventListener("aluna:feedback", (event) => {
  const detail = (event as CustomEvent<FeedbackDetail>).detail;
  if (
    detail &&
    ["success", "error", "cancel", "progress"].includes(detail.kind) &&
    typeof detail.message === "string"
  ) {
    if (detail.source) {
      activeControl = detail.source.isConnected ? detail.source : null;
    }
    emit(detail);
  }
});

document.addEventListener(
  "keydown",
  (event) => {
    if (event.key === "Enter" || event.key === " ") void unlockAudio();
  },
  true,
);
