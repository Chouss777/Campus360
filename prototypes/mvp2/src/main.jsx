import { StrictMode, useCallback, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { initialBookings } from "./data.js";
import { Header, MobileNav } from "./Shell.jsx";
import { Landing } from "./Landing.jsx";
import { Dashboard } from "./Dashboard.jsx";
import { Discovery } from "./Discovery.jsx";
import { transition } from "./motion.js";
import "./styles.css";

const readRoute = () => {
  const [path, query] = window.location.hash.slice(1).split("?");
  return { path: path || "/", params: new URLSearchParams(query) };
};

function App() {
  const [route, setRoute] = useState(readRoute);
  const [bookings, setBookings] = useState(() => new Set(initialBookings));
  const [notice, setNotice] = useState(null);
  const main = useRef(null);
  const page = { "/evenements": "events", "/espace": "space" }[route.path] || "home";

  useEffect(() => {
    const change = () => transition(() => flushSync(() => setRoute(readRoute())));
    window.addEventListener("hashchange", change);
    return () => window.removeEventListener("hashchange", change);
  }, []);

  const shown = useRef(route.path);
  useEffect(() => {
    document.title = { home: "Accueil", events: "Événements", space: "Mon espace" }[page] + ", Campus360 MVP 2";
    if (route.path === "/clubs") document.getElementById("clubs")?.scrollIntoView();
    else window.scrollTo(0, 0);
    if (shown.current !== route.path) main.current.focus({ preventScroll: true });
    shown.current = route.path;
  }, [page, route.path]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 4500);
    return () => clearTimeout(timer);
  }, [notice]);

  const toggle = useCallback((event) => {
    setBookings((current) => {
      const next = new Set(current);
      if (!next.delete(event.id)) next.add(event.id);
      return next;
    });
  }, []);
  const booking = {
    has: (event) => bookings.has(event.id),
    toggle: (event) => {
      setNotice(bookings.has(event.id) ? `Inscription annulée : ${event.titre}` : `Place réservée : ${event.titre}`);
      toggle(event);
    },
  };

  return (
    <>
      <a className="skip" href="#contenu" onClick={(e) => { e.preventDefault(); main.current.focus(); }}>Aller au contenu</a>
      <p className="ribbon">Prototype MVP 2. Données fictives, rien n’est enregistré.</p>
      <Header page={page} path={route.path} />
      <main ref={main} tabIndex={-1}>
        {page === "home" && <Landing />}
        {page === "events" && <Discovery key={route.params.toString()} params={route.params} booking={booking} />}
        {page === "space" && <Dashboard booking={booking} />}
      </main>
      <MobileNav page={page} path={route.path} />
      <p className="toast" role="status" data-on={!!notice || undefined}>{notice}</p>
    </>
  );
}

createRoot(document.getElementById("root")).render(<StrictMode><App /></StrictMode>);
