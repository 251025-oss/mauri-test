import { Navigate, useNavigate } from "react-router-dom";
import { useProgress } from "../state/progress";
import { CATEGORIES, parcours } from "../state/base";
import { Check, Lock, Star, Trophy } from "../components/Icons";

// Décalage horizontal des nœuds pour dessiner un chemin sinueux.
const OFFSETS = [0, 44, 70, 44, 0, -44, -70, -44];

export default function Learn() {
  const { state, todayXp } = useProgress();
  const navigate = useNavigate();
  if (!state.niveau) return <Navigate to="/niveau" replace />;

  const niveau = state.niveau;
  const lecons = parcours(niveau);
  const done = state.completed[String(niveau) as "1" | "2"] ?? 0;
  const goalPct = Math.min(100, Math.round((todayXp / state.dailyGoal) * 100));

  return (
    <main className="page">
      <div className="card" style={{ padding: "14px 16px", display: "flex", gap: 14, alignItems: "center" }}>
        <span style={{ color: "var(--gold-dark)" }}><Trophy size={34} /></span>
        <div style={{ flex: 1 }}>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 15 }}>
            <span>Objectif du jour · Niveau {niveau}</span>
            <span style={{ color: "var(--ink-soft)" }}>{Math.min(todayXp, state.dailyGoal)} / {state.dailyGoal} XP</span>
          </div>
          <div className="goal-bar"><div style={{ width: `${goalPct}%` }} /></div>
        </div>
      </div>

      {CATEGORIES.map((cat, c) => {
        const items = lecons.map((l, idx) => ({ l, idx })).filter(({ l }) => l.type === cat.type);
        return (
          <section key={cat.type} aria-label={cat.label}>
            <div className={`unit-header unit-${cat.tone}`}>
              <div>
                <p style={{ margin: 0, fontSize: 13, letterSpacing: "0.08em", textTransform: "uppercase" }}>
                  Étape {c + 1} · Niveau {niveau}
                </p>
                <h2>{cat.label}</h2>
                <p>{cat.subtitle}</p>
              </div>
            </div>
            <div className="path">
              {items.map(({ l, idx }, i) => {
                const status = idx < done ? "done" : idx === done ? "current" : "locked";
                const isTrophy = i === items.length - 1;
                return (
                  <div key={l.id} className="node-wrap" style={{ transform: `translateX(${OFFSETS[idx % OFFSETS.length]}px)` }}>
                    {status === "current" && <span className="start-bubble">COMMENCER</span>}
                    <button
                      className={`node ${status}`}
                      disabled={status === "locked"}
                      onClick={() => navigate(`/lecon/${idx}`)}
                      aria-label={`${l.titre}${status === "locked" ? " (verrouillée)" : status === "done" ? " (terminée)" : ""}`}
                    >
                      {status === "locked" ? <Lock /> : status === "done" ? <Check /> : isTrophy ? <Trophy /> : <Star />}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
    </main>
  );
}
