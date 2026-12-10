import { useEffect, useMemo, useRef, useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router-dom";
import { entree, lire, parcours, questions } from "../state/base";
import { MAX_HEARTS, PERFECT_BONUS, useProgress, XP_PER_CORRECT } from "../state/progress";
import { Bolt, Check, Cross, Emblem, Heart, Target } from "../components/Icons";

const PRAISE = ["Excellent !", "Bravo !", "Parfait !", "Bien joué !", "Super !"];

export default function Lesson() {
  const { index } = useParams();
  const lessonIndex = Number(index ?? 0);
  const navigate = useNavigate();
  const { state, recordLesson } = useProgress();
  const niveau = state.niveau;

  const lecon = niveau ? parcours(niveau)[lessonIndex] : undefined;
  // Les questions sont tirées une fois par leçon ; les réponses fausses sont reposées à la fin.
  const initial = useMemo(() => (lecon && niveau ? questions(lecon, niveau) : []), [lecon, niveau]);
  const [queue, setQueue] = useState(initial);
  const [pos, setPos] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [verdict, setVerdict] = useState<boolean | null>(null);
  const [hearts, setHearts] = useState(MAX_HEARTS);
  const [solved, setSolved] = useState(0);
  const [attempts, setAttempts] = useState(0);
  const [correctAttempts, setCorrectAttempts] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [combo, setCombo] = useState(0);
  const [shake, setShake] = useState(false);
  const [pronMsg, setPronMsg] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const recorded = useRef(false);

  const total = initial.length;
  const q = queue[pos];
  const bonne = q ? entree(q.entryId) : null;
  const finished = solved >= total || hearts <= 0;
  const passed = hearts > 0 && solved >= total;
  const xpEarned = solved * XP_PER_CORRECT + (passed && mistakes === 0 ? PERFECT_BONUS : 0);

  // Enregistre le résultat une seule fois, à la fin de la leçon.
  useEffect(() => {
    if (!done || recorded.current || !niveau) return;
    recorded.current = true;
    recordLesson({ niveau, lessonIndex, xpEarned, answered: attempts, correct: correctAttempts, passed });
  }, [done, niveau, lessonIndex, xpEarned, attempts, correctAttempts, passed, recordLesson]);

  if (!niveau) return <Navigate to="/niveau" replace />;
  if (!lecon || !q || !bonne) return <Navigate to="/apprendre" replace />;

  const verifier = () => {
    if (!q || !selected || verdict !== null) return;
    const ok = selected === q.entryId;
    setAttempts((n) => n + 1);
    if (ok) {
      setSolved((n) => n + 1);
      setCorrectAttempts((n) => n + 1);
      setCombo((c) => c + 1);
    } else {
      setHearts((h) => h - 1);
      setMistakes((m) => m + 1);
      setCombo(0);
      setQueue((qu) => [...qu, q]);
      setShake(true);
      setTimeout(() => setShake(false), 400);
    }
    setVerdict(ok);
  };

  const continuer = () => {
    if (finished) {
      setDone(true);
      return;
    }
    setSelected(null);
    setVerdict(null);
    setPronMsg(null);
    setPos((p) => p + 1);
  };

  if (done) {
    const accuracy = attempts ? Math.round((correctAttempts / attempts) * 100) : 0;
    return (
      <div className={`result ${passed ? "" : "fail"}`}>
        <Emblem size={110} color={passed ? "var(--gold)" : "var(--red)"} />
        <h1>{passed ? (mistakes === 0 ? "Leçon parfaite !" : "Leçon terminée !") : "Plus de cœurs…"}</h1>
        <p>{passed ? `${lecon.titre} réussie. Continue comme ça !` : "Pas grave, chaque erreur t'apprend quelque chose. Réessaie !"}</p>
        <div className="result-stats">
          <div className="rstat gold"><div className="lbl">XP gagnés</div><div className="val"><Bolt /> {xpEarned}</div></div>
          <div className="rstat green"><div className="lbl">Précision</div><div className="val"><Target /> {accuracy}%</div></div>
          <div className="rstat red"><div className="lbl">Cœurs</div><div className="val"><Heart /> {Math.max(hearts, 0)}</div></div>
        </div>
        <div className="result-actions">
          <button className="btn block" onClick={() => navigate("/apprendre")}>Continuer</button>
          {!passed && <button className="btn ghost block" onClick={() => navigate(0)}>Réessayer</button>}
        </div>
      </div>
    );
  }

  const isFeedback = verdict !== null;
  const progressPct = (solved / total) * 100;

  return (
    <div className="lesson">
      <div className="flag-stripe" />
      <div className="lesson-top">
        <button className="icon-btn" onClick={() => navigate("/apprendre")} aria-label="Quitter la leçon">
          <Cross size={26} />
        </button>
        <div className="progress" role="progressbar" aria-valuenow={solved} aria-valuemin={0} aria-valuemax={total}>
          <div style={{ width: `${Math.max(progressPct, 3)}%` }} />
        </div>
        <span className="stat hearts" aria-label={`${hearts} cœurs restants`}><Heart size={26} /> {hearts}</span>
      </div>

      <main className="lesson-body">
        {combo >= 3 && <div className="combo">🔥 {combo} BONNES RÉPONSES D'AFFILÉE</div>}
        <h2>Que veut dire ce mot ?</h2>

        <div className="prompt-row">
          <div className="prompt-avatar"><Emblem size={44} /></div>
          <div className="prompt-bubble">
            <div className="pulaar-word">
              <span dir="ltr" lang="ff">{bonne.pular}</span>
              <button
                className="sound-btn"
                onClick={async () => setPronMsg(await lire(bonne))}
                aria-label="Écouter la prononciation"
              >🔊</button>
            </div>
            <div className="phonetique" dir="ltr">{bonne.lecture_fr}</div>
            {pronMsg && <div className="notice error" role="status" style={{ marginTop: 8 }}>{pronMsg}</div>}
            <div className="prompt-meta">
              <span className="tag">{lecon.titre}</span>
              <span className="tag gold">Niveau {niveau}</span>
            </div>
          </div>
        </div>

        <div className={`options ${shake ? "shake" : ""}`} role="radiogroup" aria-label="Traductions possibles">
          {q.options.map((opt, i) => {
            let cls = "";
            if (isFeedback) {
              if (opt.id === q.entryId) cls = "correct";
              else if (opt.id === selected) cls = "wrong";
            } else if (opt.id === selected) cls = "selected";
            return (
              <button
                key={opt.id}
                role="radio"
                aria-checked={opt.id === selected}
                className={`option ${cls}`}
                disabled={isFeedback}
                onClick={() => setSelected(opt.id)}
              >
                <span className="key">{i + 1}</span>
                <span className="text ar" dir="rtl" lang="ar">{opt.text}</span>
              </button>
            );
          })}
        </div>
      </main>

      <footer className={`lesson-foot ${isFeedback ? (verdict ? "ok" : "ko") : ""}`}>
        <div className="foot-inner">
          {isFeedback ? (
            <>
              <div className="feedback" aria-live="polite">
                <span className="badge" style={{ color: verdict ? "var(--green)" : "var(--red)" }}>
                  {verdict ? <Check size={34} /> : <Cross size={30} />}
                </span>
                <div>
                  <h3>{verdict ? PRAISE[solved % PRAISE.length] : "Bonne réponse :"}</h3>
                  {!verdict && <p dir="rtl" className="ar" style={{ fontSize: 17 }}>{bonne.trad}</p>}
                </div>
              </div>
              <button className={`btn ${verdict ? "" : "red"}`} onClick={continuer} autoFocus>
                Continuer
              </button>
            </>
          ) : (
            <button className="btn" onClick={verifier} disabled={!selected}>Vérifier</button>
          )}
        </div>
      </footer>
    </div>
  );
}
