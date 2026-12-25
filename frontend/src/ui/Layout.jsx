import { useEffect, useRef, useState } from "react";
import { api, navigate } from "../api.js";
import { Action } from "../components.jsx";
import { Icon } from "./Icons.jsx";
import logo from "../assets/branding/campus360-logo.png";
import { revealSurface } from "./motion.js";
import { Assistant } from "./Assistant.jsx";

export function Layout({ user, path, onLogout, children }) {
  const [searchOpen, setSearchOpen] = useState(false);
  const searchInput = useRef(null);
  const [open, setOpen] = useState(false);
  const [mobile, setMobile] = useState(
    () => window.matchMedia("(max-width:900px)").matches,
  );
  useEffect(() => {
  if (searchOpen) searchInput.current?.focus();
  }, [searchOpen]);
  const menu = useRef(null);
  const trigger = useRef(null);
  const accountMenu = useRef(null);
  useEffect(() => {
  function handleOutsideClick(e) {
    if (
      accountMenu.current?.open &&
      !accountMenu.current.contains(e.target)
    ) {
      accountMenu.current.open = false;
    }
  }

  document.addEventListener("pointerdown", handleOutsideClick);

  return () => {
    document.removeEventListener("pointerdown", handleOutsideClick);
  };
}, []);
  function closeNavigation() {
    setOpen(false);
    if (mobile)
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
  const announcing = user?.role === "ANNONCEUR";
  const organizing = manager || announcing;
const administering = admin;  useEffect(() => {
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
  ["/events", "Événements", "calendar"],
  ["/calendar", "Calendrier", "calendar"],
  ["/clubs", "Clubs universitaires", "users"],
];


const links = administering
  ? [...campusLinks]
  : announcing
  ? [...campusLinks]
    : manager
  ? [...campusLinks]
      : student
        ? [
            ...campusLinks,
            ["/planning", "Mon planning", "calendar"],
            ["/registrations", "Mes inscriptions", "check"],
            ["/memberships", "Mes adhésions", "users"],
            ["/profile", "Profil", "user"],
          ]
        : [...campusLinks];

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
    className={`app-layout ${!user ? "guest-layout" : ""}${manager ? "manager-layout" : ""} ${student && !organizing && !administering ? "student-layout" : ""} ${organizing ? "organizer-layout" : ""} ${administering ? "admin-layout" : ""} ${path === "/home" ? "home-layout" : ""}`}    >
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
    onClick={closeNavigation}
    tabIndex={-1}
  />
)}

<aside
  ref={menu}
  className={`sidebar ${open ? "is-open" : ""}`}
  aria-label="Menu Campus360"
  inert={mobile && !open ? true : undefined}
  aria-hidden={mobile && !open ? true : undefined}
>
  <button
    className="mobile-close icon-button"
    onClick={closeNavigation}
    aria-label="Fermer le menu"
  >
    <Icon name="close" />
  </button>

  <a className="brand" href="#/home" onClick={closeNavigation}>
    <img src={logo} alt="Campus360" />
  </a>

  <p className="nav-label">MENU PRINCIPAL</p>

  <nav aria-label="Navigation principale">
   {links
  .filter(([href]) =>
    !["/registrations", "/memberships", "/profile"].includes(href)
  )
  .map(([href, label, icon]) => {
      const active =
        href === path ||
        (href === "/events" && path.startsWith("/events/")) ||
        (href === "/clubs" && path.startsWith("/clubs/"));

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
  </nav>
</aside>
      <div className="workspace" inert={open ? true : undefined}>
        <header className="topbar">
          {user && !administering && !announcing && (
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
          )}
          
            
        <div className="header-brand">
  <img
    src={logo}
    alt="Campus360"
    className="header-logo"
  />
</div>
{(administering || announcing) && (
  <nav
    className="admin-header-nav"
    aria-label={administering ? "Navigation administrateur" : "Navigation annonceur"}
  >
    {links.map(([href, label, icon]) => {
      const active =
        href === path ||
        (href === "/events" && path.startsWith("/events/")) ||
        (href === "/clubs" && path.startsWith("/clubs/"));

      return (
        <a
          key={href}
          href={`#${href}`}
          className={active ? "active" : ""}
          aria-current={active ? "page" : undefined}
        >
          <Icon name={icon} size={16} />
          <span>{label}</span>
        </a>
      );
    })}
  </nav>
)}
{manager && !mobile && (
  <nav className="manager-header-nav" aria-label="Navigation responsable">
    {links.map(([href, label, icon]) => {
      const active =
        href === path ||
        (href === "/events" && path.startsWith("/events/")) ||
        (href === "/clubs" && path.startsWith("/clubs/"));

      return (
        <a
          key={href}
          href={`#${href}`}
          className={active ? "active" : ""}
          aria-current={active ? "page" : undefined}
          title={label}
        >
          <Icon name={icon} size={16} />
          <span>{label}</span>
        </a>
      );
    })}
  </nav>
)}
{student && !organizing && !administering && (
  <nav className="student-nav" aria-label="Navigation étudiant">
    {campusLinks.map(([href, label, icon]) => {
      const active =
        href === path ||
        (href === "/events" && path.startsWith("/events/")) ||
        (href === "/clubs" && path.startsWith("/clubs/"));

      return (
        <a
          key={href}
          href={`#${href}`}
          className={active ? "active" : ""}
          aria-current={active ? "page" : undefined}
        >
          <Icon name={icon} size={18} />
          <span>{label}</span>
        </a>
      );
    })}
  </nav>
)}
{!user && (
  <nav className="student-nav guest-nav" aria-label="Navigation principale">
    {campusLinks.map(([href, label, icon]) => (
  <a
    key={href}
    href={`#${href}`}
    className={path === href ? "active" : ""}
  >
    <Icon name={icon} size={18} />
    <span>{label}</span>
  </a>
))}
  </nav>
)}
         {searchOpen ? (
  
<div
  className="global-search-hover"
  onMouseEnter={() => setSearchOpen(true)}
  onMouseLeave={() => setSearchOpen(false)}
>
  {searchOpen ? (
    <form
      className="global-search is-open"
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        const q = new FormData(e.currentTarget).get("q").trim();
        navigate(`/events${q ? `?q=${encodeURIComponent(q)}` : ""}`);
        setSearchOpen(false);
      }}
    >
      <Icon name="search" size={18} />
      <input
        ref={searchInput}
        name="q"
        aria-label="Rechercher un événement"
        placeholder="Rechercher un événement…"
        type="search"
      />
      <button type="submit" className="sr-only">
        Rechercher
      </button>
    </form>
  ) : (
    <button
      type="button"
      className="search-toggle icon-button"
      aria-label="Rechercher un événement"
    >
      <Icon name="search" size={20} />
    </button>
  )}
</div>

) : (
  <button
    type="button"
    className="search-toggle icon-button"
    aria-label="Ouvrir la recherche"
    onClick={() => setSearchOpen(true)}
  >
    <Icon name="search" size={20} />
  </button>
)}
          {user ? (
           
             


<details
  ref={accountMenu}
  className="account-menu"
  onKeyDown={(e) => {
    if (e.key === "Escape") {
      e.currentTarget.open = false;
      e.currentTarget.querySelector("summary").focus();
    }
  }}
>
  <summary
    aria-label={`Compte de ${user.prenom} ${user.nom}`}
    onClick={(e) => {
      e.preventDefault();
      e.currentTarget.parentElement.open =
        !e.currentTarget.parentElement.open;
    }}
  >
    <span className="avatar">
      {user.profile?.photoProfil ? (
        <img src={user.profile.photoProfil} alt="" />
      ) : (
        initials
      )}
    </span>
  </summary>

  <div className="account-popover">
    <div className="account-identity">

      {student && <span className="student-badge">Étudiant</span>}
      <strong>{user.prenom} {user.nom}</strong>
      <small>{user.email}</small>
    </div>
    {admin && (
  <>
    <a href="#/admin">
      <Icon name="grid" size={18} />
      <span>Tableau de bord administration</span>
    </a>

    <a href="#/admin/events">
      <Icon name="shield" size={18} />
      <span>Modération des événements</span>
    </a>

    <a href="#/admin/clubs">
      <Icon name="users" size={18} />
      <span>Gestion des clubs</span>
    </a>

    <a href="#/admin/users">
      <Icon name="user" size={18} />
      <span>Comptes et rôles</span>
    </a>
  </>
)}
{announcing && (
  <>
    <a href="#/manage">
      <Icon name="grid" size={18} />
      <span>Tableau de bord</span>
    </a>

    <a href="#/manage/events">
      <Icon name="calendar" size={18} />
      <span>Mes événements</span>
    </a>

    <a href="#/manage/events/new">
      <Icon name="plus" size={18} />
      <span>Créer un événement</span>
    </a>
  </>
)}
    {manager && (
  <>
    <a href="#/manage">
      <Icon name="grid" size={18} />
      <span>Tableau de bord du club</span>
    </a>

    <a href="#/manage/club">
      <Icon name="edit" size={18} />
      <span>Fiche du club</span>
    </a>

    <a href="#/manage/members">
      <Icon name="users" size={18} />
      <span>Membres et demandes</span>
    </a>

    <a href="#/manage/events">
      <Icon name="calendar" size={18} />
      <span>Événements du club</span>
    </a>

    <a href="#/manage/events/new">
      <Icon name="plus" size={18} />
      <span>Créer un événement</span>
    </a>
  </>
)}
    
    {student && (
      <>
        <a
          href="#/registrations"
          onClick={(e) =>
            e.currentTarget.closest("details").removeAttribute("open")
          }
        >
          <Icon name="calendar" size={18} />
          <span>Mes inscriptions</span>
        </a>

        <a
          href="#/memberships"
          onClick={(e) =>
            e.currentTarget.closest("details").removeAttribute("open")
          }
        >
          <Icon name="users" size={18} />
          <span>Mes adhésions</span>
        </a>

        <a
          href="#/profile"
          onClick={(e) =>
            e.currentTarget.closest("details").removeAttribute("open")
          }
        >
          <Icon name="user" size={18} />
          <span>Profil</span>
        </a>
      </>
    )}

    <Action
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

<footer className="site-footer old-footer">
  <div className="old-footer-brand">
    <img src={logo} alt="Campus360" />
    <p>
      <strong>Campus360</strong> · La plateforme de la vie étudiante de l’USMS.
    </p>
  </div>

  <div className="old-footer-right">
    <a
      href="https://www.instagram.com/campus360_khouribga/"
      target="_blank"
      rel="noreferrer"
    >
      Instagram
    </a>
    <span>© 2026 Campus360. Tous droits réservés.</span>
  </div>
</footer>

{(user || (path !== "/home" && path !== "/")) && <Assistant />}      </div>
    </div>
  );
}
