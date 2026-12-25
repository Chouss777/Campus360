import { useState } from "react";
import { flushSync } from "react-dom";
import { useResource } from "../hooks.js";
import { ResourceState } from "../components.jsx";
import { CampusDrawing } from "../campus/Campus.jsx";
import { DayRuler } from "../campus/DayRuler.jsx";
import { Ticket, TicketRow } from "../campus/Ticket.jsx";
import { ROOMS, byDate, dayKey, longDate, matches, monthYear, roomOf, start } from "../campus/events.js";
import { transition } from "../campus/motion.js";
import { useBooking } from "../campus/useBooking.js";

const EMPTY = { q: "", categorie: "", date: "", clubId: "", salle: "" };

export function Catalogue({ user }) {
  const params = new URLSearchParams(window.location.hash.split("?")[1] || "");
  const [filters, setFilters] = useState({ ...EMPTY, q: params.get("q") || "", salle: ROOMS[params.get("salle")] ? params.get("salle") : "" });
  const [picked, setPicked] = useState(null);
  const resource = useResource("/events"), clubs = useResource("/clubs");
  // Garde la liste affichée pendant le rechargement qui suit une réservation.
  const [kept, setKept] = useState(null);
  if (resource.data && resource.data !== kept) setKept(resource.data);
  const booking = useBooking(user, resource.reload);

  const all = [...(kept || [])].sort(byDate);
  const categories = [...new Set(all.map((event) => event.categorie))];
  const set = (change) => transition(() => flushSync(() => { setFilters((f) => ({ ...f, ...change })); setPicked(null); }));
  const type = (e) => { setFilters({ ...filters, [e.target.name]: e.target.value }); setPicked(null); };
  const keep = (event, skip) => (!filters.q.trim() || matches(event, filters.q)) && (!filters.categorie || event.categorie === filters.categorie) && (!filters.clubId || event.clubId === filters.clubId)
    && (skip === "salle" || !filters.salle || roomOf(event) === filters.salle) && (skip === "date" || !filters.date || dayKey(start(event)) === filters.date);
  const found = all.filter((event) => !event.passe && keep(event)), done = all.filter((event) => event.passe && keep(event)).reverse();
  const featured = [...found, ...done].find((event) => event.id === picked) ?? found[0];
  const months = [];
  for (const event of found) {
    if (event === featured) continue;
    const month = monthYear(start(event));
    if (months.at(-1)?.month !== month) months.push({ month, events: [] });
    months.at(-1).events.push(event);
  }
  const pick = (event) => {
    transition(() => flushSync(() => setPicked(event.id)));
    document.getElementById("en-avant").scrollIntoView({ block: "nearest" });
  };
  const perRoom = {};
  for (const event of all) if (!event.passe && roomOf(event) && keep(event, "salle")) perRoom[roomOf(event)] = (perRoom[roomOf(event)] || 0) + 1;
  const active = Object.values(filters).some(Boolean);
  const reset = <button type="button" className="link" onClick={() => set(EMPTY)}>Réinitialiser</button>;

  return (
    <div className="v2 wrap discover">
      <header className="page-head"><h1>Événements du campus</h1><p>Choisissez une date ou une salle, ou cherchez par mot-clé.</p></header>
      <ResourceState resource={kept && !resource.error ? { loading: false } : resource}>
        <DayRuler events={all.filter((event) => !event.passe && keep(event, "date"))} isMine={(event) => !!booking.of(event)} selected={filters.date} onSelect={(_, key) => set({ date: filters.date === key ? "" : key })} />
        <form className="finder" role="search" aria-label="Filtrer les événements" onSubmit={(e) => e.preventDefault()}>
          <label>Rechercher<input type="search" name="q" value={filters.q} onChange={type} placeholder="Titre ou mot-clé" /></label>
          <label>Catégorie<select name="categorie" value={filters.categorie} onChange={type}><option value="">Toutes</option>{categories.map((c) => <option key={c}>{c}</option>)}</select></label>
          <label>Date<input type="date" name="date" value={filters.date} onChange={type} /></label>
          <label>Club<select name="clubId" value={filters.clubId} onChange={type}><option value="">Tous</option>{clubs.data?.map((c) => <option key={c.id} value={c.id}>{c.nomClub}</option>)}</select></label>
        </form>
        <div className="discover-grid">
          <aside aria-label="Filtrer par salle">
            <CampusDrawing rooms={filters.salle ? [filters.salle] : Object.keys(perRoom)}
              labels={Object.keys(ROOMS).map((room) => ({ room, detail: `${perRoom[room] || 0} à venir`, pressed: filters.salle === room, onClick: () => set({ salle: filters.salle === room ? "" : room }) }))} />
            <p className="fine">Plan schématique de la faculté.</p>
          </aside>
          <div className="results">
            <div className="results-head"><p role="status"><strong>{found.length}</strong> événement{found.length > 1 ? "s" : ""} à venir{filters.date ? `, ${longDate(new Date(`${filters.date}T12:00`))}` : ""}{filters.salle ? `, ${ROOMS[filters.salle].toLowerCase()}` : ""}</p>{active && reset}</div>
            <div id="en-avant">
              {featured ? <Ticket key={featured.id} event={featured} clubs={clubs.data} booking={booking} />
                : <div className="blank"><h2>{active ? "Rien à venir avec ces critères" : "Aucun événement à venir"}</h2><p>{active ? "Essayez une autre date ou retirez un filtre." : "Les prochains événements apparaîtront ici."}</p>{active && reset}</div>}
            </div>
            {months.map(({ month, events }) => <section key={month}><h2 className="month">{month}</h2><div className="slips">{events.map((event) => <TicketRow key={event.id} event={event} clubs={clubs.data} booked={!!booking.of(event)} onSelect={pick} />)}</div></section>)}
            {done.length > 0 && <details className="past" open={(active && !found.length) || undefined}><summary>Événements passés ({done.length})</summary><div className="slips">{done.map((event) => <TicketRow key={event.id} event={event} clubs={clubs.data} selected={featured === event} onSelect={pick} />)}</div></details>}
          </div>
        </div>
      </ResourceState>
    </div>
  );
}
