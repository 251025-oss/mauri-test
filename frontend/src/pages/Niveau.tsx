import { useNavigate } from "react-router-dom";
import { NIVEAUX } from "../state/base";
import { useProgress } from "../state/progress";

/** Choix du niveau (1 ou 2) : donne le contenu proposé pour les mots, phrases et dialogues. */
export default function Niveau() {
  const { state, setNiveau } = useProgress();
  const navigate = useNavigate();
  return (
    <main className="page">
      <h2 className="section-title" style={{ marginTop: 6 }}>Choisis ton niveau</h2>
      <div className="lang-grid">
        {NIVEAUX.map((n) => (
          <button
            key={n.value}
            className={`card lang-card ${state.niveau === n.value ? "selected" : ""}`}
            onClick={() => { setNiveau(n.value); navigate("/apprendre"); }}
          >
            <span className="lang-badge" style={{ background: n.value === 1 ? "var(--green)" : "var(--red)" }}>{n.value}</span>
            <span>
              <h3>{n.label}</h3>
              <p>{n.description}</p>
            </span>
          </button>
        ))}
      </div>
      <p style={{ color: "var(--ink-soft)", fontWeight: 600, fontSize: 14, marginTop: 24, textAlign: "center" }}>
        Ensuite, le parcours commence par les mots, puis les phrases simples, puis les dialogues.
      </p>
    </main>
  );
}
