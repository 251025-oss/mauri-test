import { useNavigate } from "react-router-dom";
import { NIVEAUX } from "../state/base";
import { useI18n } from "../state/i18n";
import { useProgress } from "../state/progress";

/** Choix du niveau (1 ou 2) : donne le contenu proposé pour les mots, phrases et dialogues. */
export default function Niveau() {
  const { state, setNiveau } = useProgress();
  const { t } = useI18n();
  const navigate = useNavigate();

  const niveauInfo = (val: 1 | 2) =>
    val === 1
      ? {
          label: t("المستوى 1 · المبتدئ", "Niveau 1 · Débutant"),
          desc: t("الخطوات الأولى: التحيات، الأسئلة البسيطة، والمفردات الأساسية", "Premiers pas : salutations, questions simples, vocabulaire de base"),
        }
      : {
          label: t("المستوى 2 · المتقدّم", "Niveau 2 · Intermédiaire"),
          desc: t("خطوة إضافية: جمل أطول وحوارات يومية متكاملة", "Un cran plus loin : phrases et conversations plus riches"),
        };

  return (
    <main className="page">
      <h2 className="section-title" style={{ marginTop: 6 }}>{t("اختر مستواك", "Choisis ton niveau")}</h2>
      <div className="lang-grid">
        {NIVEAUX.map((n) => {
          const info = niveauInfo(n.value);
          return (
            <button
              key={n.value}
              className={`card lang-card ${state.niveau === n.value ? "selected" : ""}`}
              onClick={() => { setNiveau(n.value); navigate("/apprendre"); }}
            >
              <span className="lang-badge" style={{ background: n.value === 1 ? "var(--green)" : "var(--red)" }}>{n.value}</span>
              <span>
                <h3>{info.label}</h3>
                <p>{info.desc}</p>
              </span>
            </button>
          );
        })}
      </div>
      <p style={{ color: "var(--ink-soft)", fontWeight: 600, fontSize: 14, marginTop: 24, textAlign: "center" }}>
        {t(
          "يبدأ كل درس بتعلّم الكلمات المفتاحية، ثم الجمل والتعابير، يليها تمرين الفهم، ويُختتم بحوار تطبيقي.",
          "Chaque leçon commence par les mots clés, puis les phrases en contexte, un exercice QCM et un dialogue final."
        )}
      </p>
    </main>
  );
}
