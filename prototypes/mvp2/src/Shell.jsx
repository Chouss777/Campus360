import { student } from "./data.js";

const PATHS = {
  home: "M3 11 12 3l9 8M5.5 9.5V20h13V9.5M10 20v-6h4v6",
  events: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4",
  clubs: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM2.5 20c0-4 2.5-6 6.5-6s6.5 2 6.5 6M16 4.5a3.5 3.5 0 0 1 0 6.5M18 14.5c2.3.8 3.5 2.6 3.5 5.5",
  space: "M3 7h18v3a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4zM14 7v10",
  send: "M4 12h15M13 6l6 6-6 6",
  search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14ZM16 16l4.5 4.5",
};
export const Icon = ({ name, size = 22 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={PATHS[name]} /></svg>
);

const LINKS = [["home", "/", "Accueil"], ["events", "/evenements", "Événements"], ["clubs", "/clubs", "Clubs"], ["space", "/espace", "Mon espace"]];
const current = (key, page, path) => (path === "/clubs" ? key === "clubs" : key === page) ? "page" : undefined;

export function Header({ page, path }) {
  return (
    <header className="header">
      <div className="header-in">
        <a href="#/" aria-label="Campus360, accueil"><img src="/logo.webp" alt="" width="82" height="58" /></a>
        <nav aria-label="Navigation principale">
          {LINKS.map(([key, to, label]) => <a key={key} href={`#${to}`} aria-current={current(key, page, path)}>{label}</a>)}
        </nav>
        {page === "home" ? (
          <a className="btn" href="#/espace">Se connecter</a>
        ) : (
          <a className="avatar" href="#/espace" aria-label={`Espace de ${student.prenom}`}>{student.initiales}</a>
        )}
      </div>
    </header>
  );
}

export const MobileNav = ({ page, path }) => (
  <nav className="mobile-nav" aria-label="Navigation mobile">
    {LINKS.map(([key, to, label]) => <a key={key} href={`#${to}`} aria-current={current(key, page, path)}><Icon name={key} />{label}</a>)}
  </nav>
);
