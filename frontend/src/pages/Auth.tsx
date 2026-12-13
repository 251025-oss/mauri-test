import { useState } from "react";
import type { FormEvent } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { Emblem } from "../components/Icons";
import { useI18n } from "../state/i18n";
import { useProgress } from "../state/progress";

const ERROR_AR: Record<string, string> = {
  "Nom ou mot de passe incorrect.": "اسم المستخدم أو كلمة المرور غير صحيحة.",
  "Le nom doit contenir au moins 3 caractères.": "يجب أن يحتوي اسم المستخدم على 3 أحرف على الأقل.",
  "Le mot de passe doit contenir au moins 4 caractères.": "يجب أن تحتوي كلمة المرور على 4 أحرف على الأقل.",
  "Ce nom est déjà utilisé.": "اسم المستخدم هذا مستخدم بالفعل.",
};

/** Connexion et inscription (locales). Après connexion : choix du niveau si pas encore fait. */
export default function Auth() {
  const { user, state, login, signup } = useProgress();
  const { lang, t, toggleLang } = useI18n();
  const navigate = useNavigate();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  if (user) return <Navigate to={state.niveau ? "/apprendre" : "/niveau"} replace />;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const err = mode === "login" ? login(name, password) : signup(name, password);
    if (err) setError(lang === "ar" ? (ERROR_AR[err] ?? err) : err);
    else navigate(state.niveau ? "/apprendre" : "/niveau", { replace: true });
  };

  return (
    <div className="auth">
      <div className="flag-stripe" />
      <div className="auth-card card">
        <div style={{ display: "flex", justifyContent: "flex-end" }}>
          <button
            type="button"
            onClick={toggleLang}
            className="tag"
            style={{ cursor: "pointer", fontWeight: 700, border: "1px solid var(--border)" }}
          >
            {t("FR", "عربي")}
          </button>
        </div>
        <div style={{ textAlign: "center" }}><Emblem size={64} /></div>
        <h1 dir="ltr">Lin<span>guini</span></h1>
        <p className="slogan">{t("نتّحد باللغة", "S'unir par la langue")}</p>
        <div className="tabs" role="tablist">
          <button role="tab" aria-selected={mode === "login"} className={mode === "login" ? "on" : ""} onClick={() => { setMode("login"); setError(null); }}>
            {t("تسجيل الدخول", "Connexion")}
          </button>
          <button role="tab" aria-selected={mode === "signup"} className={mode === "signup" ? "on" : ""} onClick={() => { setMode("signup"); setError(null); }}>
            {t("إنشاء حساب", "Inscription")}
          </button>
        </div>
        <form onSubmit={submit} className="auth-form">
          <label>{t("اسم المستخدم", "Nom d'utilisateur")}
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t("مثال: hassen", "Ex: hassen")}
              autoComplete="username"
              maxLength={30}
              required
            />
          </label>
          <label>{t("كلمة المرور", "Mot de passe")}
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              required
            />
          </label>
          {error && <div className="notice error" role="alert">{error}</div>}
          <button className="btn block" type="submit">
            {mode === "login" ? t("دخول", "Se connecter") : t("إنشاء حسابي", "Créer mon compte")}
          </button>
        </form>
      </div>
    </div>
  );
}
