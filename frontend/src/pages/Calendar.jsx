import { useMemo, useState } from "react";
import { useResource } from "../hooks.js";
import { ResourceState } from "../components.jsx";
import { Icon } from "../ui/Icons.jsx";
import { eventDate } from "../ui/presentation.js";

const WEEKDAYS = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];
const MONTH_TITLE = new Intl.DateTimeFormat("fr-MA", { month: "long", year: "numeric", timeZone: "UTC" });
const DAY_TITLE = new Intl.DateTimeFormat("fr-MA", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });

// Dates are compared as campus calendar days (Africa/Casablanca), as plain "YYYY-MM-DD" keys.
function campusToday() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Casablanca" }).format(new Date());
}
function dayKey(event) {
  return (event.dateHeureDebutCampus || "").slice(0, 10);
}
function keyOf(year, month, day) {
  return `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}
function utcDate(key) {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

function stateOf(event, registered) {
  if (registered) return { key: "registered", label: "Inscrit", icon: "check" };
  if (event.passe) return { key: "past", label: "Terminé", icon: "clock" };
  if (event.placesRestantes === 0) return { key: "full", label: "Complet", icon: "lock" };
  return { key: "open", label: `${event.placesRestantes} places`, icon: "spark" };
}

export function EventCalendar({ user }) {
  const student = user?.role === "ETUDIANT";
  const events = useResource("/events");
  const registrations = useResource(student ? "/me/registrations" : null);
  const today = campusToday();
  const [month, setMonth] = useState(() => today.slice(0, 7));
  const [selected, setSelected] = useState(today);
  const [scope, setScope] = useState("all");

  const registered = useMemo(
    () =>
      new Set(
        (registrations.data || [])
          .filter((registration) => registration.statut === "CONFIRMEE")
          .map((registration) => registration.evenementId),
      ),
    [registrations.data],
  );
  const byDay = useMemo(() => {
    const map = new Map();
    for (const event of events.data || []) {
      if (scope === "mine" && !registered.has(event.id)) continue;
      const key = dayKey(event);
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(event);
    }
    for (const list of map.values())
      list.sort((a, b) => a.dateHeureDebutCampus.localeCompare(b.dateHeureDebutCampus));
    return map;
  }, [events.data, registered, scope]);

  const [year, monthIndex] = month.split("-").map(Number);
  const first = new Date(Date.UTC(year, monthIndex - 1, 1));
  const offset = (first.getUTCDay() + 6) % 7;
  const length = new Date(Date.UTC(year, monthIndex, 0)).getUTCDate();
  const cells = [];
  for (let i = 0; i < offset; i++) cells.push(null);
  for (let day = 1; day <= length; day++) cells.push(keyOf(year, monthIndex - 1, day));
  while (cells.length % 7) cells.push(null);

  const monthEvents = [...byDay.entries()]
    .filter(([key]) => key.startsWith(month))
    .flatMap(([, list]) => list);
  const monthRegistered = monthEvents.filter((event) => registered.has(event.id)).length;
  const selectedEvents = byDay.get(selected) || [];

  function shift(delta) {
    const date = new Date(Date.UTC(year, monthIndex - 1 + delta, 1));
    const key = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
    setMonth(key);
    setSelected(key === today.slice(0, 7) ? today : `${key}-01`);
  }

  return (
    <>
      <header className="page-heading row">
        <div>
          <h1>Calendrier des événements</h1>
          <p>
            {student
              ? "Tous les événements publiés du campus, avec ceux auxquels vous êtes inscrit."
              : "Tous les événements publiés du campus, jour par jour."}
          </p>
        </div>
        <a className="button" href="#/events">
          <Icon name="search" size={16} /> Catalogue
        </a>
      </header>
      <ResourceState resource={events}>
        <section className="card ws-calendar">
          <header className="ws-calendar-head">
            <div className="ws-calendar-nav">
              <button type="button" className="icon-button" onClick={() => shift(-1)} aria-label="Mois précédent">
                <Icon name="chevronLeft" />
              </button>
              <h2 aria-live="polite">{MONTH_TITLE.format(first)}</h2>
              <button type="button" className="icon-button" onClick={() => shift(1)} aria-label="Mois suivant">
                <Icon name="chevronRight" />
              </button>
              <button
                type="button"
                className="compact"
                onClick={() => {
                  setMonth(today.slice(0, 7));
                  setSelected(today);
                }}
              >
                Aujourd’hui
              </button>
            </div>
            <p className="ws-muted">
              {monthEvents.length} événement{monthEvents.length > 1 ? "s" : ""} ce mois
              {student && ` · ${monthRegistered} inscription${monthRegistered > 1 ? "s" : ""}`}
            </p>
            {student && (
              <div className="category-tabs" aria-label="Événements affichés">
                {[
                  ["all", "Tous les événements"],
                  ["mine", "Mes inscriptions"],
                ].map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    className={scope === key ? "selected" : ""}
                    aria-pressed={scope === key}
                    onClick={() => setScope(key)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
          </header>
          <div className="ws-calendar-grid" role="grid" aria-label={MONTH_TITLE.format(first)}>
            <div className="ws-calendar-row" role="row">
              {WEEKDAYS.map((day) => (
                <span key={day} className="ws-weekday" role="columnheader">
                  {day}
                </span>
              ))}
            </div>
            {Array.from({ length: cells.length / 7 }, (_, row) => (
              <div className="ws-calendar-row" role="row" key={row}>
                {cells.slice(row * 7, row * 7 + 7).map((key, index) => {
                  if (!key) return <span key={`empty-${index}`} className="ws-day is-outside" role="gridcell" />;
                  const list = byDay.get(key) || [];
                  const mine = list.some((event) => registered.has(event.id));
                  return (
                    <button
                      type="button"
                      role="gridcell"
                      key={key}
                      className={`ws-day ${key === today ? "is-today" : ""} ${key === selected ? "is-selected" : ""} ${key < today ? "is-past" : ""}`}
                      aria-selected={key === selected}
                      aria-label={`${DAY_TITLE.format(utcDate(key))} : ${list.length} événement${list.length > 1 ? "s" : ""}${mine ? ", dont une inscription" : ""}`}
                      onClick={() => setSelected(key)}
                    >
                      <span className="ws-day-number">{Number(key.slice(8))}</span>
                      <span className="ws-day-events">
                        {list.slice(0, 3).map((event) => {
                          const state = stateOf(event, registered.has(event.id));
                          return (
                            <span key={event.id} className={`ws-day-chip is-${state.key}`}>
                              {state.key === "registered" && <Icon name="check" size={11} />}
                              <span>
                                {event.dateHeureDebutCampus.slice(11, 16)} {event.titre}
                              </span>
                            </span>
                          );
                        })}
                        {list.length > 3 && <span className="ws-day-more">+{list.length - 3}</span>}
                      </span>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
          <ul className="ws-legend" aria-label="Légende">
            {student && (
              <li className="is-registered"><Icon name="check" size={13} /> Inscrit</li>
            )}
            <li className="is-open"><Icon name="spark" size={13} /> Places disponibles</li>
            <li className="is-full"><Icon name="lock" size={13} /> Complet</li>
            <li className="is-past"><Icon name="clock" size={13} /> Terminé</li>
          </ul>
        </section>

        <section className="ws-agenda" aria-live="polite">
          <h2>{DAY_TITLE.format(utcDate(selected))}</h2>
          {selectedEvents.length ? (
            <ul>
              {selectedEvents.map((event) => {
                const state = stateOf(event, registered.has(event.id));
                return (
                  <li key={event.id} className={`card ws-agenda-item is-${state.key}`}>
                    <span className="ws-agenda-time">
                      {eventDate(event, "time")}
                      <small>{eventDate(event, "time", true)}</small>
                    </span>
                    <div>
                      <a href={`#/events/${event.id}`}>{event.titre}</a>
                      <small>
                        <Icon name="pin" size={13} /> {event.lieu} · {event.organisateur}
                      </small>
                    </div>
                    <span className={`ws-state is-${state.key}`}>
                      <Icon name={state.icon} size={14} /> {state.label}
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="empty">
              {scope === "mine" ? "Aucune inscription ce jour-là." : "Aucun événement ce jour-là."}
            </p>
          )}
        </section>
      </ResourceState>
    </>
  );
}
