import { Navigate, Outlet, Route, Routes, useLocation } from "react-router-dom";
import Layout from "./components/Layout";
import Auth from "./pages/Auth";
import Intro from "./pages/Intro";
import Learn from "./pages/Learn";
import Lesson from "./pages/Lesson";
import Niveau from "./pages/Niveau";
import Profile from "./pages/Profile";
import { I18nProvider } from "./state/i18n";
import { useProgress } from "./state/progress";

/** Garde : connexion obligatoire, puis choix du niveau avant le parcours. */
function Protege() {
  const { user, state } = useProgress();
  const location = useLocation();
  if (!user) return <Navigate to="/connexion" replace />;
  if (!state.niveau && location.pathname !== "/niveau") return <Navigate to="/niveau" replace />;
  return <Outlet />;
}

export default function App() {
  return (
    <I18nProvider>
      <Routes>
        {/* Vidéo d'ouverture, puis connexion / inscription */}
        <Route path="/" element={<Intro />} />
        <Route path="/connexion" element={<Auth />} />

        <Route element={<Protege />}>
          <Route element={<Layout />}>
            <Route path="/niveau" element={<Niveau />} />
            <Route path="/apprendre" element={<Learn />} />
            <Route path="/profil" element={<Profile />} />
          </Route>
          {/* La leçon s'affiche en plein écran, sans barre de navigation */}
          <Route path="/lecon/:index" element={<Lesson />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </I18nProvider>
  );
}
