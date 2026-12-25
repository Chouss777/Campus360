import { useState } from "react";
import { flushSync } from "react-dom";
import { ROOMS, clubs, dayKey, longDate, matches, monthYear, past, roomOf, upcoming } from "./data.js";
import { CampusDrawing } from "./Campus.jsx";
import { DayRuler } from "./DayRuler.jsx";
import { Ticket, TicketRow } from "./Ticket.jsx";
import { transition } from "./motion.js";

const categories = [...new Set([...upcoming, ...past].map((event) => event.categorie))];
const EMPTY = { q: "", categorie: "", club: "", salle: "", jour: "" };

export function Discovery({ params, booking }) {
  const [filters, setFilters] = useState({ ...EMPTY, salle: ROOMS[params.get("salle")] ? params.get("salle") : "" });
  const [picked, setPicked] = useState(params.get("e"));
  const set = (change) => transition(() => flushSync(() => { setFilters((f) => ({ ...f, ...change })); setPicked(null); }));
  const type = (e) => { setFilters({ ...filters, [e.target.name]: e.target.value }); setPicked(null); };
  const keep = (event, skip) => (!filters.q || matches(event, filters.q)) && (!filters.categorie || event.categorie === filters.categorie) && (!filters.club || event.club === filters.club)
    && (skip === "salle" || !filters.salle || roomOf(event) === filters.salle) && (skip === "jour" || !filters.jour || dayKey(event.date) === filters.jour);
  const found = upcoming.filter((event) => keep(event)), done = past.filter((event) => keep(event));
  const featured = [...found, ...done].find((event) => event.id === picked) ?? found[0];
  const months = [...Map.groupBy(found.filter((event) => event !== featured), (event) => monthYear(event.date))];
  const pick = (event) => {
    transition(() => flushSync(() => setPicked(event.id)));
    document.getElementById("en-avant").scrollIntoView({ block: "nearest" });
  };
  const perRoom = Object.groupBy(upcoming.filter((event) => keep(event, "salle")), roomOf);
  const active = Object.values(filters).some(Boolean);
  const day = filters.jour && upcoming.find((event) => dayKey(event.date) === filters.jour);

  return (
    <div className="wrap discover">
      <header className="page-head"><h1>Que <span className="nowrap">faites-vous</span> bientôt ?</h1><p>Choisissez une date ou une salle, ou cherchez par mot-clé.</p></header>
      <DayRuler events={upcoming.filter((event) => keep(event, "jour"))} booking={booking} selected={filters.jour} onSelect={(_, key) => set({ jour: filters.jour === key ? "" : key })} />
      <form className="filters" role="search" onSubmit={(e) => e.preventDefault()}>
        <label>Rechercher<input type="search" name="q" value={filters.q} onChange={type} placeholder="Atelier, stage, théâtre" /></label>
        <label>Catégorie<select name="categorie" value={filters.categorie} onChange={type}><option value="">Toutes</option>{categories.map((c) => <option key={c}>{c}</option>)}</select></label>
        <label>Club<select name="club" value={filters.club} onChange={type}><option value="">Tous</option>{clubs.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}</select></label>
      </form>
      <div className="discover-grid">
        <aside aria-label="Filtrer par salle">
          <CampusDrawing rooms={filters.salle ? [filters.salle] : Object.keys(perRoom)}
            labels={Object.keys(ROOMS).map((room) => ({ room, detail: `${perRoom[room]?.length ?? 0} à venir`, pressed: filters.salle === room, onClick: () => set({ salle: filters.salle === room ? "" : room }) }))} />
          <p className="fine">Plan schématique. L’emplacement exact des salles est à confirmer.</p>
        </aside>
        <div className="results">
          <div className="results-head"><p role="status"><strong>{found.length}</strong> événement{found.length > 1 ? "s" : ""} à venir{day ? `, ${longDate(day.date)}` : ""}{filters.salle ? `, ${ROOMS[filters.salle].toLowerCase()}` : ""}</p>
            {active && <button type="button" className="link" onClick={() => set(EMPTY)}>Effacer les filtres</button>}</div>
          <div id="en-avant">
            {featured ? <Ticket key={featured.id} event={featured} booked={booking.has(featured)} onToggle={booking.toggle} />
              : <div className="blank"><h2>Rien ne correspond à ces critères</h2><p>Essayez une autre date ou retirez un filtre.</p><button type="button" className="btn" onClick={() => set(EMPTY)}>Effacer les filtres</button></div>}
          </div>
          {months.map(([month, events]) => <section key={month}><h2 className="month">{month}</h2><div className="rows">{events.map((event) => <TicketRow key={event.id} event={event} booked={booking.has(event)} onSelect={pick} />)}</div></section>)}
          {done.length > 0 && <details className="past"><summary>Événements passés ({done.length})</summary><div className="rows">{done.map((event) => <TicketRow key={event.id} event={event} selected={featured === event} onSelect={pick} />)}</div></details>}
        </div>
      </div>
    </div>
  );
}
