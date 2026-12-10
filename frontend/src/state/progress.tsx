// Comptes locaux + progression par utilisateur (localStorage).
// Démo uniquement : les mots de passe sont stockés en clair dans le navigateur.
// Pour la production, utiliser l'authentification du backend Django (app accounts).
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import type { Niveau } from "./base";

export const MAX_HEARTS = 5;
export const XP_PER_CORRECT = 10;
export const PERFECT_BONUS = 15;

export interface DayStat {
  xp: number;
  answered: number;
  correct: number;
  lessons: number;
}

export interface ProgressState {
  niveau: Niveau | null;
  completed: Partial<Record<"1" | "2", number>>; // leçons réussies par niveau (index dans le parcours)
  xp: number;
  streak: number;
  lastActiveDay: string | null;
  daily: Record<string, DayStat>;               // statistiques par jour (30 derniers jours)
  dailyGoal: number;
  answered: number;
  correct: number;
}

const COMPTES_KEY = "maurilingo:comptes:v2";
const SESSION_KEY = "maurilingo:session:v2";
const progressKey = (user: string) => `maurilingo:progress:v2:${user}`;

const initialState: ProgressState = {
  niveau: null,
  completed: {},
  xp: 0,
  streak: 0,
  lastActiveDay: null,
  daily: {},
  dailyGoal: 50,
  answered: 0,
  correct: 0,
};

export function today(d = new Date()): string {
  const off = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - off).toISOString().slice(0, 10);
}
function dayDiff(a: string, b: string) {
  return Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function loadProgress(user: string | null): ProgressState {
  if (!user) return initialState;
  const s = { ...initialState, ...readJson<Partial<ProgressState>>(progressKey(user), {}) };
  if (s.lastActiveDay && dayDiff(s.lastActiveDay, today()) > 1) s.streak = 0;
  return s;
}

interface LessonResult {
  niveau: Niveau;
  lessonIndex: number;
  xpEarned: number;
  answered: number;
  correct: number;
  passed: boolean;
}

interface ProgressApi {
  user: string | null;
  state: ProgressState;
  todayXp: number;
  signup: (user: string, password: string) => string | null;
  login: (user: string, password: string) => string | null;
  logout: () => void;
  setNiveau: (n: Niveau) => void;
  setDailyGoal: (goal: number) => void;
  recordLesson: (r: LessonResult) => void;
  reset: () => void;
}

const Ctx = createContext<ProgressApi | null>(null);

export function ProgressProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<string | null>(() => readJson<string | null>(SESSION_KEY, null));
  const [state, setState] = useState<ProgressState>(() => loadProgress(user));

  useEffect(() => {
    if (!user) return;
    try {
      localStorage.setItem(progressKey(user), JSON.stringify(state));
    } catch {
      /* stockage indisponible : on reste en mémoire */
    }
  }, [user, state]);

  const startSession = useCallback((name: string) => {
    setUser(name);
    setState(loadProgress(name));
    localStorage.setItem(SESSION_KEY, JSON.stringify(name));
  }, []);

  const signup = useCallback<ProgressApi["signup"]>((name, password) => {
    const u = name.trim();
    if (u.length < 3) return "Le nom doit contenir au moins 3 caractères.";
    if (password.length < 4) return "Le mot de passe doit contenir au moins 4 caractères.";
    const comptes = readJson<Record<string, string>>(COMPTES_KEY, {});
    if (comptes[u]) return "Ce nom est déjà utilisé.";
    localStorage.setItem(COMPTES_KEY, JSON.stringify({ ...comptes, [u]: password }));
    startSession(u);
    return null;
  }, [startSession]);

  const login = useCallback<ProgressApi["login"]>((name, password) => {
    const u = name.trim();
    const comptes = readJson<Record<string, string>>(COMPTES_KEY, {});
    if (!comptes[u] || comptes[u] !== password) return "Nom ou mot de passe incorrect.";
    startSession(u);
    return null;
  }, [startSession]);

  const logout = useCallback(() => {
    localStorage.removeItem(SESSION_KEY);
    setUser(null);
    setState(initialState);
  }, []);

  const setNiveau = useCallback((niveau: Niveau) => setState((s) => ({ ...s, niveau })), []);
  const setDailyGoal = useCallback((dailyGoal: number) => setState((s) => ({ ...s, dailyGoal })), []);
  const reset = useCallback(() => setState((s) => ({ ...initialState, niveau: s.niveau })), []);

  const recordLesson = useCallback((r: LessonResult) => {
    setState((s) => {
      const d = today();
      let streak = s.streak;
      if (s.lastActiveDay !== d) {
        streak = s.lastActiveDay && dayDiff(s.lastActiveDay, d) === 1 ? s.streak + 1 : 1;
      }
      const key = String(r.niveau) as "1" | "2";
      const done = s.completed[key] ?? 0;
      const prev = s.daily[d] ?? { xp: 0, answered: 0, correct: 0, lessons: 0 };
      const daily = {
        ...s.daily,
        [d]: {
          xp: prev.xp + r.xpEarned,
          answered: prev.answered + r.answered,
          correct: prev.correct + r.correct,
          lessons: prev.lessons + (r.passed ? 1 : 0),
        },
      };
      const keep = Object.keys(daily).sort().slice(-30);
      return {
        ...s,
        xp: s.xp + r.xpEarned,
        streak,
        lastActiveDay: d,
        daily: Object.fromEntries(keep.map((k) => [k, daily[k]])),
        // La leçon suivante n'est débloquée que si la leçon courante est réussie.
        completed: { ...s.completed, [key]: r.passed && r.lessonIndex >= done ? r.lessonIndex + 1 : done },
        answered: s.answered + r.answered,
        correct: s.correct + r.correct,
      };
    });
  }, []);

  const value = useMemo<ProgressApi>(
    () => ({
      user,
      state,
      todayXp: state.daily[today()]?.xp ?? 0,
      signup,
      login,
      logout,
      setNiveau,
      setDailyGoal,
      recordLesson,
      reset,
    }),
    [user, state, signup, login, logout, setNiveau, setDailyGoal, recordLesson, reset],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useProgress() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useProgress doit être utilisé dans <ProgressProvider>");
  return ctx;
}
