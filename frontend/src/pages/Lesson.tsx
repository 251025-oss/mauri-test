import { useEffect, useMemo, useRef, useState } from "react";
import { Navigate, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { fetchLeconDetail, lireElement } from "../api/client";
import type { LeconDetail, LeconElement } from "../api/types";
import { Bolt, Check, Cross, Emblem, Heart, Target } from "../components/Icons";
import { useI18n } from "../state/i18n";
import { MAX_HEARTS, PERFECT_BONUS, useProgress, XP_PER_CORRECT } from "../state/progress";
import { getDialogueScene, getElementSymbol, getThemeSymbol } from "../state/symbols";

const PRAISE_AR = ["ممتاز!", "أحسنت!", "رائع جداً!", "إجابة صحيحة!", "واصل التقدم!"];
const PRAISE_FR = ["Excellent !", "Bravo !", "Parfait !", "Bien joué !", "Super !"];

interface QuizItem {
  target: LeconElement;
  options: { code: string; text: string }[];
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function EmojiPill({
  item,
  themeContext,
  size = "lg",
}: {
  item: LeconElement;
  themeContext: string;
  size?: "lg" | "md";
}) {
  const sym = getElementSymbol(item.texte_arabe, item.texte_pulaar, themeContext);
  const isLg = size === "lg";
  return (
    <div
      aria-hidden="true"
      style={{
        background: sym.bg,
        border: `2px solid ${sym.border}`,
        borderRadius: 18,
        padding: isLg ? "12px 14px" : "8px 10px",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: isLg ? 8 : 4,
        minWidth: isLg ? 64 : 50,
        boxShadow: "0 4px 12px rgba(0,0,0,0.05)",
        flexShrink: 0,
      }}
    >
      <span style={{ fontSize: isLg ? 30 : 22, lineHeight: 1 }}>{sym.primary}</span>
      <span style={{ fontSize: isLg ? 24 : 18, lineHeight: 1 }}>{sym.secondary}</span>
    </div>
  );
}

export default function Lesson() {
  const { index: leconCode } = useParams();
  const [searchParams] = useSearchParams();
  const lessonIndex = Number(searchParams.get("idx") ?? 0);
  const navigate = useNavigate();
  const { state, recordLesson } = useProgress();
  const { isAr, t, toggleLang } = useI18n();
  const niveau = state.niveau;

  const [lecon, setLecon] = useState<LeconDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadErr, setLoadErr] = useState<string | null>(null);

  const [stage, setStage] = useState<1 | 2 | 3 | 4>(1);
  const [cardIdx, setCardIdx] = useState(0);

  const [quizQueue, setQuizQueue] = useState<QuizItem[]>([]);
  const [qPos, setQPos] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [verdict, setVerdict] = useState<boolean | null>(null);
  const [hearts, setHearts] = useState(MAX_HEARTS);
  const [solved, setSolved] = useState(0);
  const [attempts, setAttempts] = useState(0);
  const [correctAttempts, setCorrectAttempts] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [combo, setCombo] = useState(0);
  const [shake, setShake] = useState(false);

  const [done, setDone] = useState(false);
  const recorded = useRef(false);

  useEffect(() => {
    if (!leconCode) return;
    let active = true;
    setLoading(true);
    fetchLeconDetail(leconCode)
      .then((data) => {
        if (!active) return;
        setLecon(data);
        setLoadErr(null);
      })
      .catch(() => {
        if (!active) return;
        setLoadErr(t("تعذّر تحميل بيانات هذا الدرس.", "Impossible de charger ce contenu de leçon."));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [leconCode, t]);

  const { words, phrases, dialogue } = useMemo(() => {
    const els = [...(lecon?.elements ?? [])].sort((a, b) => a.ordre - b.ordre);
    const w = els.filter((e) => e.etape === 1);
    const p = els.filter((e) => e.etape === 2);
    const d = els
      .filter((e) => e.etape === 3)
      .sort((a, b) => (a.dialogue_num ?? 0) - (b.dialogue_num ?? 0) || a.ordre - b.ordre);
    return { words: w, phrases: p, dialogue: d };
  }, [lecon]);

  const initialQuiz = useMemo<QuizItem[]>(() => {
    const targets = phrases.length > 0 ? phrases : words;
    const pool = [...phrases, ...words];
    return targets.map((target) => {
      const distractors = shuffle(
        pool.filter((cand) => cand.code !== target.code && cand.texte_arabe !== target.texte_arabe)
      ).slice(0, 3);
      const options = shuffle([target, ...distractors]).map((item) => ({
        code: item.code,
        text: item.texte_arabe,
      }));
      return { target, options };
    });
  }, [words, phrases]);

  useEffect(() => {
    if (!lecon) return;
    setQuizQueue(initialQuiz);
    setQPos(0);
    setCardIdx(0);
    if (words.length > 0) setStage(1);
    else if (phrases.length > 0) setStage(2);
    else if (initialQuiz.length > 0) setStage(3);
    else if (dialogue.length > 0) setStage(4);
  }, [lecon, words.length, phrases.length, dialogue.length, initialQuiz]);

  const totalQuiz = initialQuiz.length;
  const passed = hearts > 0 && solved >= totalQuiz;
  const xpEarned =
    (lecon?.xp_reward ?? 20) +
    solved * XP_PER_CORRECT +
    (passed && mistakes === 0 ? PERFECT_BONUS : 0);

  useEffect(() => {
    if (!done || recorded.current || !niveau) return;
    recorded.current = true;
    recordLesson({
      niveau,
      lessonIndex,
      xpEarned,
      answered: attempts,
      correct: correctAttempts,
      passed,
    });
  }, [done, niveau, lessonIndex, xpEarned, attempts, correctAttempts, passed, recordLesson]);

  if (!niveau) return <Navigate to="/niveau" replace />;

  if (loading) {
    return (
      <div className="lesson" style={{ justifyContent: "center", alignItems: "center" }}>
        <p>{t("جاري تحضير الدرس...", "Préparation de la leçon...")}</p>
      </div>
    );
  }

  if (loadErr || !lecon) {
    return (
      <div className="lesson" style={{ justifyContent: "center", alignItems: "center", padding: 24 }}>
        <div className="notice error">{loadErr ?? t("الدرس غير موجود.", "Leçon introuvable.")}</div>
        <button className="btn" style={{ marginTop: 16 }} onClick={() => navigate("/apprendre")}>
          {t("العودة إلى الدروس", "Retour aux leçons")}
        </button>
      </div>
    );
  }

  const themeContext = `${lecon.theme_nom_ar} ${lecon.theme_nom_fr}`;
  const themeSym = getThemeSymbol(themeContext);
  const themeDisplayName = isAr ? lecon.theme_nom_ar || lecon.theme_nom_fr : lecon.theme_nom_fr;

  if (done) {
    const accuracy = attempts ? Math.round((correctAttempts / attempts) * 100) : 100;
    return (
      <div className={`result ${passed ? "" : "fail"}`}>
        <Emblem size={110} color={passed ? "var(--gold)" : "var(--red)"} />
        <h1>
          {passed
            ? mistakes === 0
              ? t("درس مثالي! أحسنت", "Leçon parfaite !")
              : t("أتممت الدرس بنجاح!", "Leçon terminée !")
            : t("انتهت المحاولات…", "Plus de cœurs…")}
        </h1>
        <p>
          {passed
            ? t(
                `أكملت الدرس ${lecon.numero} (${themeDisplayName}) بجميع مراحله الأربع.`,
                `Leçon ${lecon.numero} (${themeDisplayName}) réussie à travers les 4 étapes.`
              )
            : t(
                "لا بأس، كل خطأ يساعدك على التعلّم. حاول مرة أخرى!",
                "Pas grave, chaque erreur t'apprend quelque chose. Réessaie !"
              )}
        </p>
        <div className="result-stats">
          <div className="rstat gold">
            <div className="lbl">{t("نقاط XP", "XP gagnés")}</div>
            <div className="val"><Bolt /> {xpEarned}</div>
          </div>
          <div className="rstat green">
            <div className="lbl">{t("الدقة", "Précision")}</div>
            <div className="val"><Target /> {accuracy}%</div>
          </div>
          <div className="rstat red">
            <div className="lbl">{t("القلوب", "Cœurs")}</div>
            <div className="val"><Heart /> {Math.max(hearts, 0)}</div>
          </div>
        </div>
        <div className="result-actions">
          <button className="btn block" onClick={() => navigate("/apprendre")}>
            {t("متابعة", "Continuer")}
          </button>
          {!passed && (
            <button className="btn ghost block" onClick={() => navigate(0)}>
              {t("إعادة المحاولة", "Réessayer")}
            </button>
          )}
        </div>
      </div>
    );
  }

  const stageLabels = [
    t("1. الكلمات", "1. Mots"),
    t("2. الجمل", "2. Phrases"),
    t("3. التمرين", "3. Exercice"),
    t("4. الحوار", "4. Dialogue"),
  ];
  const progressPct = ((stage - 1) / 4) * 100 + 20;

  const goAfterQuiz = () => {
    if (dialogue.length > 0) setStage(4);
    else setDone(true);
  };

  // Bandeau visuel rappelant toujours le thème en cours
  const ThemeBanner = () => (
    <div
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 8,
        background: themeSym.bg,
        border: `1.5px solid ${themeSym.border}`,
        borderRadius: 999,
        padding: "6px 14px",
        marginBottom: 12,
        fontSize: 14,
        fontWeight: 700,
      }}
    >
      <span style={{ fontSize: 18 }}>{themeSym.primary}</span>
      <span>{themeSym.secondary}</span>
      <span>{themeDisplayName}</span>
    </div>
  );

  // --- ÉTAPES 1 (MOTS) ET 2 (PHRASES) ---
  if (stage === 1 || stage === 2) {
    const items = stage === 1 ? words : phrases;
    const item = items[cardIdx];

    const nextCard = () => {
      if (cardIdx + 1 < items.length) {
        setCardIdx((c) => c + 1);
      } else if (stage === 1) {
        setCardIdx(0);
        if (phrases.length > 0) setStage(2);
        else if (totalQuiz > 0) setStage(3);
        else goAfterQuiz();
      } else {
        setCardIdx(0);
        if (totalQuiz > 0) setStage(3);
        else goAfterQuiz();
      }
    };

    return (
      <div className="lesson">
        <div className="flag-stripe" />
        <div className="lesson-top">
          <button className="icon-btn" onClick={() => navigate("/apprendre")} aria-label={t("إغلاق الدرس", "Quitter la leçon")}>
            <Cross size={26} />
          </button>
          <div className="progress">
            <div style={{ width: `${progressPct}%` }} />
          </div>
          <button type="button" onClick={toggleLang} className="tag" style={{ cursor: "pointer", fontWeight: 700 }}>
            {t("FR", "عربي")}
          </button>
        </div>

        <main className="lesson-body">
          <ThemeBanner />

          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 12 }}>
            {stageLabels.map((lbl, i) => (
              <span
                key={lbl}
                className={`tag ${stage === i + 1 ? "gold" : ""}`}
                style={{ opacity: stage === i + 1 ? 1 : 0.55, fontWeight: stage === i + 1 ? 800 : 600 }}
              >
                {lbl}
              </span>
            ))}
          </div>

          <h2>
            {stage === 1
              ? t(
                  `المرحلة 1: تعلّم الكلمات المفتاحية (${cardIdx + 1}/${items.length})`,
                  `Étape 1 : Découvrir les mots clés (${cardIdx + 1}/${items.length})`
                )
              : t(
                  `المرحلة 2: الكلمات في جمل وتعابير (${cardIdx + 1}/${items.length})`,
                  `Étape 2 : Les mots dans des phrases (${cardIdx + 1}/${items.length})`
                )}
          </h2>

          {item && (
            <div className="card" style={{ marginTop: 18, padding: "20px 18px", display: "flex", gap: 16, alignItems: "center" }}>
              <EmojiPill item={item} themeContext={themeContext} size="lg" />

              <div style={{ flex: 1 }}>
                <div className="pulaar-word" style={{ justifyContent: "space-between" }}>
                  <span dir="ltr" lang="ff" style={{ fontSize: stage === 1 ? 28 : 22 }}>
                    {item.texte_pulaar}
                  </span>
                  <button
                    type="button"
                    className="sound-btn"
                    onClick={() => lireElement(item)}
                    disabled={!item.audio_url}
                    title={item.audio_url ? undefined : t("الصوت غير متوفر بعد", "Audio pas encore généré")}
                    aria-label={t("استمع للنطق", "Écouter la prononciation")}
                  >
                    🔊
                  </button>
                </div>

                {item.prononciation_arabe && (
                  <div className="phonetique ar" dir="rtl" lang="ar" style={{ fontSize: 18, color: "var(--green-dark)", marginTop: 6 }}>
                    {t("النطق:", "Prononciation :")} {item.prononciation_arabe}
                  </div>
                )}

                <hr style={{ border: "none", borderTop: "1px solid var(--border)", margin: "12px 0" }} />

                <div className="ar" dir="rtl" lang="ar" style={{ fontSize: 22, fontWeight: 800, color: "var(--ink)" }}>
                  {item.texte_arabe}
                </div>

                <div className="prompt-meta" style={{ marginTop: 14 }}>
                  <span className="tag">{themeSym.primary} {themeDisplayName}</span>
                  <span className="tag gold">{t(`الدرس ${lecon.numero}`, `Leçon ${lecon.numero}`)}</span>
                </div>
              </div>
            </div>
          )}
        </main>

        <footer className="lesson-foot">
          <div className="foot-inner" style={{ justifyContent: "space-between", gap: 12 }}>
            {item && (
              <button
                type="button"
                className="btn ghost"
                onClick={() => lireElement(item)}
                disabled={!item.audio_url}
                title={item.audio_url ? undefined : t("الصوت غير متوفر بعد", "Audio pas encore généré")}
              >
                🔊 {t("استمع", "Écouter")}
              </button>
            )}
            <button type="button" className="btn" onClick={nextCard} autoFocus>
              {cardIdx + 1 < items.length
                ? t("التالي", "Suivant")
                : stage === 1 && phrases.length > 0
                ? t("الانتقال إلى الجمل ←", "Passer aux phrases →")
                : t("الانتقال إلى التمرين ←", "Passer à l'exercice →")}
            </button>
          </div>
        </footer>
      </div>
    );
  }

  // --- ÉTAPE 4 : DIALOGUE FINAL AVEC DÉCOR DE SCÈNE ET AVATARS DE RÔLES ---
  if (stage === 4) {
    const scene = getDialogueScene(
      themeContext,
      dialogue.map((d) => d.texte_arabe)
    );

    return (
      <div className="lesson">
        <div className="flag-stripe" />
        <div className="lesson-top">
          <button className="icon-btn" onClick={() => navigate("/apprendre")} aria-label={t("إغلاق الدرس", "Quitter la leçon")}>
            <Cross size={26} />
          </button>
          <div className="progress">
            <div style={{ width: "95%" }} />
          </div>
          <button type="button" onClick={toggleLang} className="tag" style={{ cursor: "pointer", fontWeight: 700 }}>
            {t("FR", "عربي")}
          </button>
        </div>

        <main className="lesson-body">
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 12 }}>
            {stageLabels.map((lbl, i) => (
              <span key={lbl} className={`tag ${i === 3 ? "gold" : ""}`} style={{ fontWeight: i === 3 ? 800 : 600 }}>
                {lbl}
              </span>
            ))}
          </div>

          <div
            className="card"
            style={{
              background: scene.sceneBadge.bg,
              border: `2px solid ${scene.sceneBadge.border}`,
              padding: "14px 16px",
              display: "flex",
              alignItems: "center",
              gap: 14,
              marginBottom: 16,
            }}
          >
            <div style={{ fontSize: 34, lineHeight: 1 }}>
              {scene.sceneBadge.primary} {scene.sceneBadge.secondary}
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: 19 }}>
                {isAr ? scene.sceneTitleAr : scene.sceneTitleFr}
              </h2>
              <p style={{ margin: "4px 0 0", fontSize: 14, color: "var(--ink-soft)" }}>
                {t(
                  `حوار تطبيقي حول: ${themeDisplayName}`,
                  `Dialogue en situation : ${themeDisplayName}`
                )}
              </p>
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {dialogue.map((line, i) => {
              const isSecond = i % 2 === 1;
              const avatar = isSecond ? scene.speaker2Avatar : scene.speaker1Avatar;
              const defaultRole = isSecond
                ? isAr
                  ? scene.speaker2RoleAr
                  : scene.speaker2RoleFr
                : isAr
                ? scene.speaker1RoleAr
                : scene.speaker1RoleFr;
              const speakerLabel = line.locuteur ? `${defaultRole} (${line.locuteur})` : defaultRole;

              return (
                <div
                  key={line.code}
                  className="card"
                  style={{
                    padding: "14px 16px",
                    borderInlineStart: `5px solid ${isSecond ? "var(--gold)" : "var(--green)"}`,
                    display: "flex",
                    gap: 14,
                    alignItems: "center",
                  }}
                >
                  <div
                    aria-hidden="true"
                    style={{
                      width: 54,
                      height: 54,
                      borderRadius: "50%",
                      background: isSecond ? "#fffbeb" : "#ecfdf5",
                      border: `2px solid ${isSecond ? "var(--gold)" : "var(--green)"}`,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: 30,
                      flexShrink: 0,
                    }}
                  >
                    {avatar}
                  </div>

                  <div style={{ flex: 1 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                      <span className={`tag ${isSecond ? "gold" : ""}`}>{speakerLabel}</span>
                      <button
                        type="button"
                        className="sound-btn"
                        onClick={() => lireElement(line)}
                        disabled={!line.audio_url}
                        title={line.audio_url ? undefined : t("الصوت غير متوفر بعد", "Audio pas encore généré")}
                        aria-label={t("استمع", "Écouter")}
                      >
                        🔊
                      </button>
                    </div>
                    <div dir="ltr" lang="ff" style={{ fontSize: 19, fontWeight: 800, color: "var(--green-dark)" }}>
                      {line.texte_pulaar}
                    </div>
                    {line.prononciation_arabe && (
                      <div className="ar" dir="rtl" style={{ fontSize: 15, color: "var(--ink-soft)", marginTop: 2 }}>
                        {line.prononciation_arabe}
                      </div>
                    )}
                    <div className="ar" dir="rtl" style={{ fontSize: 17, fontWeight: 700, marginTop: 6 }}>
                      {line.texte_arabe}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </main>

        <footer className="lesson-foot">
          <div className="foot-inner">
            <button type="button" className="btn" onClick={() => setDone(true)} autoFocus>
              {t("إنهاء الدرس والحصول على النقاط", "Terminer la leçon")}
            </button>
          </div>
        </footer>
      </div>
    );
  }

  // --- ÉTAPE 3 : EXERCICE QCM ---
  const q = quizQueue[qPos];
  if (!q) {
    goAfterQuiz();
    return null;
  }

  const isFeedback = verdict !== null;
  const quizFinished = solved >= totalQuiz || hearts <= 0;

  const verifier = () => {
    if (!selected || verdict !== null) return;
    const ok = selected === q.target.code;
    setAttempts((n) => n + 1);
    if (ok) {
      setSolved((n) => n + 1);
      setCorrectAttempts((n) => n + 1);
      setCombo((c) => c + 1);
    } else {
      setHearts((h) => h - 1);
      setMistakes((m) => m + 1);
      setCombo(0);
      setQuizQueue((qu) => [...qu, q]);
      setShake(true);
      setTimeout(() => setShake(false), 400);
    }
    setVerdict(ok);
  };

  const continuerQuiz = () => {
    if (quizFinished) {
      if (hearts <= 0) setDone(true);
      else goAfterQuiz();
      return;
    }
    setSelected(null);
    setVerdict(null);
    setQPos((p) => p + 1);
  };

  return (
    <div className="lesson">
      <div className="flag-stripe" />
      <div className="lesson-top">
        <button className="icon-btn" onClick={() => navigate("/apprendre")} aria-label={t("إغلاق الدرس", "Quitter la leçon")}>
          <Cross size={26} />
        </button>
        <div className="progress" role="progressbar" aria-valuenow={solved} aria-valuemin={0} aria-valuemax={totalQuiz}>
          <div style={{ width: `${Math.max((solved / Math.max(totalQuiz, 1)) * 100, 10)}%` }} />
        </div>
        <span className="stat hearts" aria-label={t(`${hearts} قلوب متبقية`, `${hearts} cœurs restants`)}>
          <Heart size={26} /> {hearts}
        </span>
      </div>

      <main className="lesson-body">
        <ThemeBanner />

        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 12 }}>
          {stageLabels.map((lbl, i) => (
            <span key={lbl} className={`tag ${i === 2 ? "gold" : ""}`} style={{ fontWeight: i === 2 ? 800 : 600 }}>
              {lbl}
            </span>
          ))}
        </div>

        {combo >= 3 && (
          <div className="combo">
            🔥 {t(`${combo} إجابات صحيحة متتالية!`, `${combo} BONNES RÉPONSES D'AFFILÉE`)}
          </div>
        )}

        <h2>{t("المرحلة 3: اختر الترجمة الصحيحة", "Étape 3 : Choisis la bonne traduction")}</h2>

        <div className="prompt-row">
          <EmojiPill item={q.target} themeContext={themeContext} size="md" />
          <div className="prompt-bubble">
            <div className="pulaar-word">
              <span dir="ltr" lang="ff">{q.target.texte_pulaar}</span>
              <button
                type="button"
                className="sound-btn"
                onClick={() => lireElement(q.target)}
                disabled={!q.target.audio_url}
                title={q.target.audio_url ? undefined : t("الصوت غير متوفر بعد", "Audio pas encore généré")}
                aria-label={t("استمع للنطق", "Écouter la prononciation")}
              >
                🔊
              </button>
            </div>
            {q.target.prononciation_arabe && (
              <div className="phonetique ar" dir="rtl" lang="ar">{q.target.prononciation_arabe}</div>
            )}
            <div className="prompt-meta">
              <span className="tag">{themeSym.primary} {themeDisplayName}</span>
              <span className="tag gold">{t(`المستوى ${niveau}`, `Niveau ${niveau}`)}</span>
            </div>
          </div>
        </div>

        <div className={`options ${shake ? "shake" : ""}`} role="radiogroup" aria-label={t("الترجمات المقترحة", "Traductions possibles")}>
          {q.options.map((opt, i) => {
            let cls = "";
            if (isFeedback) {
              if (opt.code === q.target.code) cls = "correct";
              else if (opt.code === selected) cls = "wrong";
            } else if (opt.code === selected) cls = "selected";
            return (
              <button
                key={opt.code}
                type="button"
                role="radio"
                aria-checked={opt.code === selected}
                className={`option ${cls}`}
                disabled={isFeedback}
                onClick={() => setSelected(opt.code)}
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
                  <h3>
                    {verdict
                      ? isAr
                        ? PRAISE_AR[solved % PRAISE_AR.length]
                        : PRAISE_FR[solved % PRAISE_FR.length]
                      : t("الإجابة الصحيحة هي:", "Bonne réponse :")}
                  </h3>
                  {!verdict && (
                    <p dir="rtl" className="ar" style={{ fontSize: 17 }}>
                      {q.target.texte_arabe}
                    </p>
                  )}
                </div>
              </div>
              <button type="button" className={`btn ${verdict ? "" : "red"}`} onClick={continuerQuiz} autoFocus>
                {t("متابعة", "Continuer")}
              </button>
            </>
          ) : (
            <button type="button" className="btn" onClick={verifier} disabled={!selected}>
              {t("تحقّق", "Vérifier")}
            </button>
          )}
        </div>
      </footer>
    </div>
  );
}
