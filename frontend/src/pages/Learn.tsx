import { useEffect, useMemo, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { fetchProgrammes } from "../api/client";
import type { ProgrammeItem } from "../api/types";
import { Check, Lock, Star, Trophy } from "../components/Icons";
import { useI18n } from "../state/i18n";
import { useProgress } from "../state/progress";
import { getThemeSymbol } from "../state/symbols";

const OFFSETS = [0, 44, 70, 44, 0, -44, -70, -44];
const TONES: ("green" | "gold" | "red")[] = ["green", "gold", "red"];

export default function Learn() {
  const { state, todayXp } = useProgress();
  const { isAr, t } = useI18n();
  const navigate = useNavigate();
  const [programmes, setProgrammes] = useState<ProgrammeItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchProgrammes("fuc")
      .then((data) => {
        if (!active) return;
        setProgrammes(data);
        setErr(null);
      })
      .catch(() => {
        if (!active) return;
        setErr(
          t(
            "تعذّر الاتصال بخادم Django. تأكد من تشغيل python manage.py runserver.",
            "Impossible de joindre le serveur Django. Vérifie que python manage.py runserver tourne."
          )
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [t]);

  const niveau = state.niveau;

  const themes = useMemo(() => {
    if (!programmes.length || !niveau) return [];
    const sorted = [...programmes].sort((a, b) => a.ordre - b.ordre);
    const selectedProgs =
      niveau === 1 ? sorted.filter((p) => p.ordre === 1) : sorted.filter((p) => p.ordre >= 2);
    const list = selectedProgs.length ? selectedProgs : sorted;
    return list.flatMap((p) => [...p.themes].sort((a, b) => a.ordre - b.ordre));
  }, [programmes, niveau]);

  if (!niveau) return <Navigate to="/niveau" replace />;

  const done = state.completed[String(niveau) as "1" | "2"] ?? 0;
  const goalPct = Math.min(100, Math.round((todayXp / state.dailyGoal) * 100));

  let globalIdx = 0;

  return (
    <main className="page">
      <div className="card" style={{ padding: "14px 16px", display: "flex", gap: 14, alignItems: "center" }}>
        <span style={{ color: "var(--gold-dark)" }}><Trophy size={34} /></span>
        <div style={{ flex: 1 }}>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 15 }}>
            <span>{t(`الهدف اليومي · المستوى ${niveau}`, `Objectif du jour · Niveau ${niveau}`)}</span>
            <span style={{ color: "var(--ink-soft)" }}>{Math.min(todayXp, state.dailyGoal)} / {state.dailyGoal} XP</span>
          </div>
          <div className="goal-bar"><div style={{ width: `${goalPct}%` }} /></div>
        </div>
      </div>

      {loading && (
        <div className="card" style={{ padding: 24, textAlign: "center", marginTop: 16 }}>
          {t("جاري تحميل الدروس من قاعدة البيانات...", "Chargement des leçons depuis la base de données...")}
        </div>
      )}

      {err && (
        <div className="notice error" role="alert" style={{ marginTop: 16 }}>
          {err}
        </div>
      )}

      {!loading &&
        !err &&
        themes.map((theme, tIdx) => {
          const tone = TONES[tIdx % TONES.length];
          const leconsSorted = [...theme.lecons].sort((a, b) => a.ordre - b.ordre);
          const themeTitle = isAr ? theme.nom_ar || theme.nom_fr : theme.nom_fr || theme.nom_ar;
          const themeSub = isAr ? theme.nom_fr : theme.nom_ar;
          const themeSym = getThemeSymbol(`${theme.nom_ar} ${theme.nom_fr}`);

          return (
            <section key={theme.code} aria-label={themeTitle}>
              <div
                className={`unit-header unit-${tone}`}
                style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 14 }}
              >
                <div>
                  <p style={{ margin: 0, fontSize: 13, letterSpacing: "0.04em" }}>
                    {t(`المحور ${tIdx + 1} · المستوى ${niveau}`, `Thème ${tIdx + 1} · Niveau ${niveau}`)}
                  </p>
                  <h2>{themeTitle}</h2>
                  {themeSub && <p>{themeSub}</p>}
                </div>
                <div
                  aria-hidden="true"
                  style={{
                    background: "rgba(255,255,255,0.22)",
                    borderRadius: 16,
                    padding: "10px 14px",
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                    fontSize: 28,
                    flexShrink: 0,
                  }}
                >
                  <span>{themeSym.primary}</span>
                  <span style={{ fontSize: 22 }}>{themeSym.secondary}</span>
                </div>
              </div>
              <div className="path">
                {leconsSorted.map((lec, i) => {
                  const idx = globalIdx++;
                  const status = idx < done ? "done" : idx === done ? "current" : "locked";
                  const isTrophy = i === leconsSorted.length - 1;
                  return (
                    <div
                      key={lec.code}
                      className="node-wrap"
                      style={{ transform: `translateX(${OFFSETS[idx % OFFSETS.length]}px)` }}
                    >
                      {status === "current" && (
                        <span className="start-bubble">{t("ابدأ", "COMMENCER")}</span>
                      )}
                      <button
                        className={`node ${status}`}
                        disabled={status === "locked"}
                        onClick={() => navigate(`/lecon/${lec.code}?idx=${idx}`)}
                        title={t(`الدرس ${lec.numero}`, `Leçon ${lec.numero}`)}
                        aria-label={t(`الدرس ${lec.numero}`, `Leçon ${lec.numero}`)}
                      >
                        {status === "locked" ? (
                          <Lock />
                        ) : status === "done" ? (
                          <Check />
                        ) : isTrophy ? (
                          <Trophy />
                        ) : (
                          <Star />
                        )}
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
