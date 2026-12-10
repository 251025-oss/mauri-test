import { useNavigate } from "react-router-dom";
import { CATEGORIES, NIVEAUX, parcours } from "../state/base";
import { today, useProgress } from "../state/progress";
import { Bolt, Flame, Target, Trophy } from "../components/Icons";
import { GraphiquePrecision, GraphiqueXp } from "../components/Graphiques";

const GOALS = [
  { xp: 20, label: "Tranquille" },
  { xp: 50, label: "Régulier" },
  { xp: 100, label: "Sérieux" },
  { xp: 200, label: "Intense" },
];
const DAYS = 14;

/** Les 14 derniers jours, du plus ancien au plus récent. */
function derniersJours() {
  return Array.from({ length: DAYS }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (DAYS - 1 - i));
    return { key: today(d), label: `${d.getDate()}/${d.getMonth() + 1}` };
  });
}

export default function Profile() {
  const { user, state, todayXp, logout, setNiveau, setDailyGoal, reset } = useProgress();
  const navigate = useNavigate();
  const niveau = state.niveau ?? 1;
  const lecons = parcours(niveau);
  const done = state.completed[String(niveau) as "1" | "2"] ?? 0;
  const accuracy = state.answered ? Math.round((state.correct / state.answered) * 100) : 0;
  const lessonsDone = Object.values(state.completed).reduce((a, b) => a + (b ?? 0), 0);

  const jours = derniersJours();
  const xpParJour = jours.map((j) => ({ label: j.label, v: state.daily[j.key]?.xp ?? 0 }));
  const precisionParJour = jours.map((j) => {
    const s = state.daily[j.key];
    return { label: j.label, v: s && s.answered ? Math.round((s.correct / s.answered) * 100) : null };
  });
  const totalJours = Object.keys(state.daily).length;

  return (
    <main className="page">
      <div className="card profile-head">
        <div className="avatar">{(user ?? "A").charAt(0).toUpperCase()}</div>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 20 }}>{user}</div>
          <p style={{ margin: "6px 0 0", color: "var(--ink-soft)", fontSize: 14 }}>Niveau {niveau} · Linguini</p>
        </div>
        <button className="btn ghost" onClick={logout}>Déconnexion</button>
      </div>

      <h2 className="section-title">Statistiques</h2>
      <div className="stat-grid">
        <div className="card stat-card"><span style={{ color: "#f08a00" }}><Flame size={30} /></span><div><b>{state.streak}</b><span>Jours de série</span></div></div>
        <div className="card stat-card"><span style={{ color: "var(--gold-dark)" }}><Bolt size={30} /></span><div><b>{state.xp}</b><span>XP au total</span></div></div>
        <div className="card stat-card"><span style={{ color: "var(--green)" }}><Trophy size={30} /></span><div><b>{lessonsDone}</b><span>Leçons réussies</span></div></div>
        <div className="card stat-card"><span style={{ color: "var(--red)" }}><Target size={30} /></span><div><b>{accuracy}%</b><span>Précision globale</span></div></div>
      </div>

      <h2 className="section-title">Évolution · 14 derniers jours</h2>
      <div className="card" style={{ padding: 16 }}>
        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
          <b>XP par jour</b>
          <span style={{ color: "var(--ink-soft)", fontSize: 14 }}>Objectif {state.dailyGoal} XP · aujourd'hui {todayXp}</span>
        </div>
        <GraphiqueXp labels={jours.map((j) => j.label)} xp={xpParJour.map((x) => x.v)} objectif={state.dailyGoal} />
        {totalJours === 0 && <p style={{ color: "var(--ink-soft)", fontSize: 14, textAlign: "center" }}>Termine une leçon pour voir ta progression ici.</p>}
      </div>
      <div className="card" style={{ padding: 16, marginTop: 14 }}>
        <b>Précision par jour</b>
        <GraphiquePrecision labels={jours.map((j) => j.label)} precision={precisionParJour.map((x) => x.v)} />
      </div>

      <h2 className="section-title">Progression · Niveau {niveau}</h2>
      <div className="card" style={{ padding: "6px 16px" }}>
        {CATEGORIES.map((c, i) => {
          const liste = lecons.map((l, idx) => ({ l, idx })).filter(({ l }) => l.type === c.type);
          const fait = liste.filter(({ idx }) => idx < done).length;
          return (
            <div key={c.type} style={{ padding: "12px 0", borderTop: i ? "2px solid var(--line)" : 0 }}>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span>{c.label}</span>
                <span style={{ color: "var(--ink-soft)", fontSize: 14 }}>{fait}/{liste.length}</span>
              </div>
              <div className="goal-bar" style={{ height: 10, marginTop: 6 }}>
                <div style={{ width: `${(fait / liste.length) * 100}%`, background: "var(--green)" }} />
              </div>
            </div>
          );
        })}
      </div>

      <h2 className="section-title">Niveau</h2>
      <div className="stat-grid">
        {NIVEAUX.map((n) => (
          <button
            key={n.value}
            className={`card stat-card ${niveau === n.value ? "lang-card selected" : ""}`}
            style={{ textAlign: "left", fontFamily: "inherit" }}
            onClick={() => { setNiveau(n.value); navigate("/apprendre"); }}
          >
            <div><b style={{ fontSize: 17 }}>{n.label}</b><span>{n.value === 1 ? "Débutant" : "Intermédiaire"}</span></div>
          </button>
        ))}
      </div>

      <h2 className="section-title">Objectif quotidien</h2>
      <div className="stat-grid">
        {GOALS.map((g) => (
          <button
            key={g.xp}
            className={`card stat-card ${state.dailyGoal === g.xp ? "lang-card selected" : ""}`}
            style={{ textAlign: "left", fontFamily: "inherit" }}
            onClick={() => setDailyGoal(g.xp)}
          >
            <div><b style={{ fontSize: 17 }}>{g.label}</b><span>{g.xp} XP / jour</span></div>
          </button>
        ))}
      </div>

      <div style={{ textAlign: "center", marginTop: 30 }}>
        <button
          className="btn ghost"
          style={{ color: "var(--red)" }}
          onClick={() => { if (window.confirm("Effacer ta progression ?")) reset(); }}
        >
          Réinitialiser la progression
        </button>
      </div>
    </main>
  );
}
