import type {
  CheckAnswerRequest,
  CheckAnswerResponse,
  ExerciseQuestion,
  LanguageCode,
  LeconDetail,
  LeconElement,
  ProgrammeItem,
} from "./types";
import * as demo from "./demo";

const API_BASE: string = import.meta.env.VITE_API_BASE ?? "/api/v1";

export class ApiError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

export type Mode = "api" | "demo";
let mode: Mode | null = null;
const listeners = new Set<(m: Mode) => void>();

export function getMode(): Mode | null {
  return mode;
}
export function onModeChange(fn: (m: Mode) => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
function setMode(m: Mode) {
  if (mode !== m) {
    mode = m;
    listeners.forEach((fn) => fn(m));
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    ...init,
  });
  const isJson = res.headers.get("content-type")?.includes("application/json");
  if (!isJson) throw new TypeError("Backend unreachable");
  const body = await res.json();
  if (!res.ok) throw new ApiError(body?.detail ?? `Erreur ${res.status}`, res.status);
  return body as T;
}

async function withFallback<T>(apiCall: () => Promise<T>, demoCall: () => T): Promise<T> {
  if (mode === "demo") return demoCall();
  try {
    const result = await apiCall();
    setMode("api");
    return result;
  } catch (err) {
    if (err instanceof ApiError) {
      setMode("api");
      throw err;
    }
    setMode("demo");
    return demoCall();
  }
}

export function fetchRandomExercise(language: LanguageCode): Promise<ExerciseQuestion> {
  return withFallback(
    () => request<ExerciseQuestion>(`/exercises/random/?language_code=${language}`),
    () => demo.randomExercise(language),
  );
}

export function checkAnswer(payload: CheckAnswerRequest): Promise<CheckAnswerResponse> {
  return withFallback(
    () =>
      request<CheckAnswerResponse>(`/exercises/check/`, {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    () => demo.checkAnswer(payload),
  );
}

export async function fetchProgrammes(language: LanguageCode = "fuc"): Promise<ProgrammeItem[]> {
  const data = await request<ProgrammeItem[]>(`/programmes/?language_code=${language}`);
  setMode("api");
  return data;
}

export async function fetchLeconDetail(code: string): Promise<LeconDetail> {
  const data = await request<LeconDetail>(`/lecons/${encodeURIComponent(code)}/`);
  setMode("api");
  return data;
}

/** Joue l'enregistrement audio s'il existe, sinon utilise la synthèse vocale du navigateur. */
export function lireElement(el: Pick<LeconElement, "texte_pulaar" | "audio_url">) {
  if (el.audio_url) {
    const audio = new Audio(el.audio_url);
    audio.play().catch(() => {});
    return;
  }
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  const s = window.speechSynthesis;
  s.cancel();
  const u = new SpeechSynthesisUtterance(el.texte_pulaar);
  const voix = s.getVoices();
  const voixFr = voix.find((v) => v.lang.toLowerCase().startsWith("fr"));
  if (voixFr) u.voice = voixFr;
  u.lang = "fr-FR";
  u.rate = 0.82;
  window.setTimeout(() => s.speak(u), 80);
}

export function resetMode() {
  mode = null;
}
