import { useState } from "react";
import type { FormEvent } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { useProgress } from "../state/progress";
import { Emblem } from "../components/Icons";

/** Connexion et inscription (locales). Après connexion : choix du niveau si pas encore fait. */
export default function Auth() {
  const { user, state, login, signup } = useProgress();
  const navigate = useNavigate();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  if (user) return <Navigate to={state.niveau ? "/apprendre" : "/niveau"} replace />;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const err = mode === "login" ? login(name, password) : signup(name, password);
    if (err) setError(err);
    else navigate(state.niveau ? "/apprendre" : "/niveau", { replace: true });
  };

  return (
    <div className="auth">
      <div className="flag-stripe" />
      <div className="auth-card card">
        <div style={{ textAlign: "center" }}><Emblem size={64} /></div>
        <h1>Lin<span>guini</span></h1>
        <p className="slogan">S'unir par la langue</p>
        <div className="tabs" role="tablist">
          <button role="tab" aria-selected={mode === "login"} className={mode === "login" ? "on" : ""} onClick={() => { setMode("login"); setError(null); }}>Connexion</button>
          <button role="tab" aria-selected={mode === "signup"} className={mode === "signup" ? "on" : ""} onClick={() => { setMode("signup"); setError(null); }}>Inscription</button>
        </div>
        <form onSubmit={submit} className="auth-form">
          <label>Nom d'utilisateur
            <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="username" maxLength={30} required />
          </label>
          <label>Mot de passe
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === "login" ? "current-password" : "new-password"} required />
          </label>
          {error && <div className="notice error" role="alert">{error}</div>}
          <button className="btn block" type="submit">{mode === "login" ? "Se connecter" : "Créer mon compte"}</button>
        </form>
      </div>
    </div>
  );
}
