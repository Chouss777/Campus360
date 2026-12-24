import { useEffect, useRef, useState } from "react";
import { api, navigate } from "../api.js";
import { Action } from "../components.jsx";
import { Icon } from "./Icons.jsx";
import logo from "../assets/branding/campus360-logo.png";
import { revealSurface } from "./motion.js";
import { Assistant } from "./Assistant.jsx";
import { RoleBadge } from "./workspace.jsx";

export function Layout({ user, path, onLogout, children }) {
  const [open, setOpen] = useState(false);
  const [mobile, setMobile] = useState(
    () => window.matchMedia("(max-width:900px)").matches,
  );
  const menu = useRef(null);
  const trigger = useRef(null);
  const accountMenu = useRef(null);
  function closeNavigation() {
    setOpen(false);
    if (collapsible)
      requestAnimationFrame(() =>
        document.getElementById("main-content")?.focus(),
      );
  }
  useEffect(() => {
    const content = document.getElementById("main-content");
    content?.focus({ preventScroll: true });
    const entrance = revealSurface(content);
    return () => entrance?.cancel();
  }, [path]);
  const student = user?.role === "ETUDIANT";
  const manager =
    student && user.clubs.some((c) => c.roleDansClub === "RESPONSABLE");
  const organizer = manager || user?.role === "ANNONCEUR";
  const admin = user?.role === "ADMINISTRATEUR";
  const organizing =
    organizer && (path.startsWith("/manage") || user?.role === "ANNONCEUR");
  const administering = admin && path.startsWith("/admin");
  // Students and visitors get a hidden sidebar opened from the menu button; managers keep a compact one.
  const drawer = !admin && !organizer;
  const collapsible = mobile || drawer;
  useEffect(() => {
    const media = window.matchMedia("(max-width:900px)");
    const update = () => {
      setMobile(media.matches);
      setOpen(false);
    };
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  const campusLinks = [
    ["/home", "Accueil", "home"],
    ["/events", "Événements", "search"],
    ["/calendar", "Calendrier", "calendar"],
    ["/clubs", "Clubs universitaires", "users"],
  ];
  // One stable menu per role: each workspace keeps its own section, whatever page is open.
  const sections = [
    admin && [
      "ADMINISTRATION",
      [
        ["/admin", "Tableau de bord", "chart"],
        ["/admin/users", "Utilisateurs", "user"],
        ["/admin/clubs", "Clubs", "grid"],
        ["/admin/events", "Événements", "shield"],
      ],
    ],
    user?.role === "ANNONCEUR" && [
      "ESPACE ANNONCEUR",
      [
        ["/manage", "Tableau de bord", "chart"],
        ["/manage/events", "Mes événements", "calendar"],
        ["/manage/events/new", "Créer un événement", "plus"],
      ],
    ],
    manager && [
      "MON CLUB",
      [
        ["/manage", "Tableau de bord du club", "chart"],
        ["/manage/club", "Fiche du club", "edit"],
        ["/manage/members", "Membres et demandes", "users"],
        ["/manage/events", "Événements du club", "calendar"],
        ["/manage/events/new", "Créer un événement", "plus"],
      ],
    ],
    ["CAMPUS", campusLinks],
    student && [
      "MON ESPACE",
      [
        ["/registrations", "Mes inscriptions", "check"],
        ["/memberships", "Mes adhésions", "users"],
        ["/profile", "Profil", "user"],
      ],
    ],
  ].filter(Boolean);
  const exactOnly = ["/admin", "/manage", "/home"];
  const isActive = (href) =>
    href === path ||
    (!exactOnly.includes(href) &&
      href !== "/manage/events" &&
      path.startsWith(`${href}/`)) ||
    (href === "/manage/events" && path === "/manage/events") ||
    (href === "/registrations" && path === "/planning");
  useEffect(() => {
    if (!open) return;
    const original = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const first = menu.current?.querySelector("button, a");
    first?.focus();
    function keydown(e) {
      if (e.key === "Escape") {
        setOpen(false);
        requestAnimationFrame(() => trigger.current?.focus());
      }
      if (e.key === "Tab") {
        const nodes = [...menu.current.querySelectorAll("button, a")];
        const first = nodes[0],
          last = nodes.at(-1);
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    }
    document.addEventListener("keydown", keydown);
    return () => {
      document.body.style.overflow = original;
      document.removeEventListener("keydown", keydown);
    };
  }, [open]);
  const initials = user
    ? `${user.prenom?.[0] || ""}${user.nom?.[0] || ""}`
    : "";
  function rememberPublicDetail() {
    if (/^\/(events|clubs)\/[0-9a-f-]{36}$/i.test(path)) {
      sessionStorage.setItem("campus360:returnTo", path);
    }
  }
  return (
    <div
      className={`app-layout ${drawer ? "drawer-layout" : "compact-sidebar"} ${!user ? "guest-layout" : ""} ${organizing ? "organizer-layout" : ""} ${administering ? "admin-layout" : ""} ${path === "/home" ? "home-layout" : ""}`}
    >
      <a
        className="skip-link"
        href="#main-content"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById("main-content").focus();
        }}
      >
        Aller au contenu
      </a>
      {open && (
        <button
          className="menu-backdrop"
          aria-label="Fermer le menu"
          onClick={() => {
            setOpen(false);
            requestAnimationFrame(() => trigger.current?.focus());
          }}
          tabIndex={-1}
        />
      )}
      <aside
        ref={menu}
        className={`sidebar ${open ? "is-open" : ""}`}
        aria-label="Menu Campus360"
        inert={collapsible && !open ? true : undefined}
        aria-hidden={collapsible && !open ? true : undefined}
      >
        <button
          className="mobile-close icon-button"
          onClick={() => {
            setOpen(false);
            requestAnimationFrame(() => trigger.current?.focus());
          }}
          aria-label="Fermer le menu"
        >
          <Icon name="close" />
        </button>
        <a className="brand" href="#/home" onClick={closeNavigation}>
          <img src={logo} alt="Campus360 — La plateforme de la vie étudiante" />
        </a>
        <nav aria-label="Navigation principale" className="ws-nav">
          {sections.map(([title, items]) => (
            <div className="ws-nav-section" key={title}>
              <p className="nav-label">{title}</p>
              {items.map(([href, label, icon]) => {
                const active = isActive(href);
                return (
                  <a
                    key={href}
                    href={`#${href}`}
                    className={active ? "active" : ""}
                    aria-current={active ? "page" : undefined}
                    onClick={closeNavigation}
                  >
                    <Icon name={icon} />
                    <span>{label}</span>
                  </a>
                );
              })}
            </div>
          ))}
        </nav>
        {!admin && !organizer && (
        <div className="sidebar-note">
          <strong>
            {organizing
              ? "Campus360 · Organisateur"
              : "Votre campus, en un seul endroit"}
          </strong>
          <p>
            {organizing
              ? "Préparez vos événements et animez la vie du campus."
              : "Retrouvez vos activités, vos clubs et vos inscriptions."}
          </p>
          <a href="#/events" onClick={closeNavigation}>
            Explorer le campus <Icon name="arrow" size={14} />
          </a>
        </div>
        )}
      </aside>
      <div className="workspace" inert={open ? true : undefined}>
        <header className="topbar">
          <button
            ref={trigger}
            className="mobile-menu icon-button"
            aria-label="Ouvrir le menu"
            aria-expanded={open}
            onClick={() => {
              accountMenu.current?.removeAttribute("open");
              setOpen(true);
            }}
          >
            <Icon name="menu" />
          </button>
          {path === "/home" && (
            <div className="greeting">
              <strong>
                {user ? `Bonjour, ${user.prenom}` : "Bienvenue sur Campus360"}{" "}
                <span aria-hidden="true">👋</span>
              </strong>
              <span>
                {user
                  ? "Explorez ce qui se passe sur votre campus."
                  : "Découvrez la vie étudiante à l'USMS."}
              </span>
            </div>
          )}
          <form
            className="global-search"
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              const q = new FormData(e.currentTarget).get("q").trim();
              navigate(`/events${q ? `?q=${encodeURIComponent(q)}` : ""}`);
            }}
          >
            <Icon name="search" size={18} />
            <input
              name="q"
              aria-label="Rechercher un événement"
              placeholder="Rechercher un événement…"
              type="search"
            />
            <button type="submit" className="sr-only">
              Rechercher
            </button>
          </form>
          {user && (
            <p className="connected-as" title={`Connecté en tant que ${user.prenom} ${user.nom}`}>
              <RoleBadge role={user.role} />
              {manager && <span className="role-badge role-responsable">Responsable</span>}
              <strong>
                {user.prenom} {user.nom}
              </strong>
            </p>
          )}
          {user ? (
            <details
              ref={accountMenu}
              className="account-menu"
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  e.currentTarget.removeAttribute("open");
                  e.currentTarget.querySelector("summary").focus();
                }
              }}
            >
              <summary aria-label={`Compte de ${user.prenom} ${user.nom}`}>
                <span className="avatar">
                  {user.profile?.photoProfil ? (
                    <img src={user.profile.photoProfil} alt="" />
                  ) : (
                    initials
                  )}
                </span>
              </summary>
              <div className="account-popover">
                <strong>
                  {user.prenom} {user.nom}
                </strong>
                <small>{user.email}</small>
                {student && (
                  <a
                    href="#/profile"
                    onClick={(e) =>
                      e.currentTarget.closest("details").removeAttribute("open")
                    }
                  >
                    Mon profil
                  </a>
                )}
                <Action
                  success="Vous êtes déconnecté. À bientôt !"
                  onClick={async () => {
                    await api("/auth/session", { method: "DELETE" });
                    onLogout();
                    navigate("/home");
                  }}
                >
                  <Icon name="logout" size={16} /> Se déconnecter
                </Action>
              </div>
            </details>
          ) : (
            <nav className="guest-actions" aria-label="Accès au compte">
              <a className="button primary login-link" href="#/login" onClick={rememberPublicDetail}>
                Se connecter
              </a>
              <a className="button register-link" href="#/register" onClick={rememberPublicDetail}>
                Créer un compte
              </a>
            </nav>
          )}
        </header>
        <main id="main-content" data-page={path} tabIndex={-1}>
          {children}
        </main>
        <footer className="site-footer">
          <img src="/footer-mark.png" alt="" width="24" height="24" />
          <p>
            <strong>Campus360</strong> · La plateforme de la vie étudiante de l’USMS.
          </p>
          <a href="https://www.instagram.com/campus360_khouribga/" target="_blank" rel="noreferrer">
            Instagram
          </a>
          <small>© {new Date().getFullYear()} Campus360. Tous droits réservés.</small>
        </footer>
        {user && <Assistant />}
      </div>
    </div>
  );
}
