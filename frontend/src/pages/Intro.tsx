import { useNavigate } from "react-router-dom";
import { useState } from "react";
import { Emblem } from "../components/Icons";

/** Vidéo d'ouverture : affichée avant la connexion et l'inscription. */
export default function Intro() {
  const navigate = useNavigate();
  const [fallback, setFallback] = useState(false);
  const suivant = () => navigate("/connexion", { replace: true });

  return (
    <div className="intro">
      <video
        className="intro-video"
        src="/intro.mp4"
        autoPlay
        playsInline
        onEnded={suivant}
        onError={() => setFallback(true)}
      />
      <div className="intro-bar">
        <div className="intro-brand"><Emblem size={34} /> <b>Lin<span>guini</span></b><span className="slogan-inline">S'unir par la langue</span></div>
        <button className="btn gold" onClick={suivant}>{fallback ? "Commencer" : "Passer"}</button>
      </div>
    </div>
  );
}
