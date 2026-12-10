import { Link, NavLink, Outlet } from "react-router-dom";
import { useProgress } from "../state/progress";
import { Bolt, Emblem, Flame, Home, Star, User } from "./Icons";

/** Logo en haut de l'application : emblème + nom. */
export function Logo() {
  return (
    <Link to="/apprendre" className="logo" aria-label="Linguini — accueil">
      <Emblem size={30} />
      <span className="logo-name">Lin<span>guini</span></span>
    </Link>
  );
}

export function TopBar() {
  const { state } = useProgress();
  return (
    <header className="topbar">
      <div className="flag-stripe" />
      <div className="topbar-inner">
        <Logo />
        <div className="stats">
          <span className={`stat streak ${state.streak ? "" : "muted"}`} title="Série de jours">
            <Flame /> {state.streak}
          </span>
          <span className="stat xp" title="Points d'expérience">
            <Bolt /> {state.xp}
          </span>
        </div>
      </div>
    </header>
  );
}

export default function Layout() {
  return (
    <div className="app-shell">
      <TopBar />
      <Outlet />
      <nav className="bottomnav" aria-label="Navigation principale">
        <div className="bottomnav-inner">
          <NavLink to="/apprendre"><Home />Apprendre</NavLink>
          <NavLink to="/niveau"><Star />Niveau</NavLink>
          <NavLink to="/profil"><User />Profil</NavLink>
        </div>
      </nav>
    </div>
  );
}
