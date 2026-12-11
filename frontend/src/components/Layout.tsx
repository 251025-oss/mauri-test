import { Link, NavLink, Outlet } from "react-router-dom";
import { useI18n } from "../state/i18n";
import { useProgress } from "../state/progress";
import { Bolt, Emblem, Flame, Home, Star, User } from "./Icons";

/** Logo en haut de l'application : emblème + nom. */
export function Logo() {
  const { t } = useI18n();
  return (
    <Link to="/apprendre" className="logo" aria-label={t("لينغويني — الرئيسية", "Linguini — accueil")}>
      <Emblem size={30} />
      <span className="logo-name" dir="ltr">Lin<span>guini</span></span>
    </Link>
  );
}

export function TopBar() {
  const { state } = useProgress();
  const { t, toggleLang } = useI18n();
  return (
    <header className="topbar">
      <div className="flag-stripe" />
      <div className="topbar-inner">
        <Logo />
        <div className="stats">
          <button
            type="button"
            onClick={toggleLang}
            className="tag"
            style={{ cursor: "pointer", fontWeight: 700, border: "1px solid var(--border)" }}
            title={t("تغيير اللغة إلى الفرنسية", "Passer l'interface en arabe")}
          >
            {t("FR", "عربي")}
          </button>
          <span className={`stat streak ${state.streak ? "" : "muted"}`} title={t("سلسلة الأيام المتتالية", "Série de jours")}>
            <Flame /> {state.streak}
          </span>
          <span className="stat xp" title={t("نقاط الخبرة", "Points d'expérience")}>
            <Bolt /> {state.xp}
          </span>
        </div>
      </div>
    </header>
  );
}

export default function Layout() {
  const { t } = useI18n();
  return (
    <div className="app-shell">
      <TopBar />
      <Outlet />
      <nav className="bottomnav" aria-label={t("القائمة الرئيسية", "Navigation principale")}>
        <div className="bottomnav-inner">
          <NavLink to="/apprendre"><Home />{t("تعلّم", "Apprendre")}</NavLink>
          <NavLink to="/niveau"><Star />{t("المستوى", "Niveau")}</NavLink>
          <NavLink to="/profil"><User />{t("حسابي", "Profil")}</NavLink>
        </div>
      </nav>
    </div>
  );
}
