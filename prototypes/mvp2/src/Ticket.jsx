import { useRef, useState } from "react";
import { TODAY, clubById, dayNumber, hours, longDate, seats, shortMonth } from "./data.js";

const TONES = { Technologie: "violet", Culture: "deep", "Entrepreneuriat social": "lavender", Campus: "white" };

export function ticketState(event, booked) {
  if (event.statut === "SUSPENDU") return "Suspendu";
  if (event.statut === "ANNULE") return "Annulé";
  if (event.end <= TODAY) return "Terminé";
  return booked ? "Place réservée" : seats(event);
}

const Logo = ({ event }) => clubById[event.club]
  ? <img src={`/${clubById[event.club].logo}`} alt="" width="52" height="52" loading="lazy" />
  : <span className="ticket-uni" aria-hidden="true">FPK</span>;
const Stub = ({ event, booked }) => (
  <div className="stub"><strong>{dayNumber(event.date)}</strong><span>{shortMonth(event.date)}</span><em>{ticketState(event, booked)}</em></div>
);

/** Grand billet : s'incline sous le curseur, se retourne, et sa souche se détache une fois la place réservée. */
export function Ticket({ event, booked = false, onToggle, href, heading: Heading = "h2" }) {
  const root = useRef(null);
  const [flipped, setFlipped] = useState(false);
  const open = event.statut === "PUBLIE" && event.end > TODAY;
  const tilt = (e) => {
    if (e.pointerType !== "mouse") return;
    const r = root.current.getBoundingClientRect();
    root.current.style.setProperty("--ry", `${((e.clientX - r.left) / r.width - 0.5) * 9}deg`);
    root.current.style.setProperty("--rx", `${(0.5 - (e.clientY - r.top) / r.height) * 7}deg`);
  };
  const rest = () => { root.current.style.setProperty("--ry", "0deg"); root.current.style.setProperty("--rx", "0deg"); };
  return (
    <article ref={root} className="ticket" data-tone={open ? TONES[event.categorie] : "off"} data-booked={booked || undefined} data-flipped={flipped || undefined} onPointerMove={tilt} onPointerLeave={rest}>
      <div className="ticket-body">
        <div className="face" inert={flipped}>
          <div className="ticket-main">
            <Logo event={event} />
            <Heading className="ticket-title">{event.titre}</Heading>
            <p>{event.lieu}<br />{longDate(event.date)}, {hours(event)}</p>
            {event.statut === "SUSPENDU" && <p className="ticket-note">Événement temporairement suspendu. Votre inscription est conservée.</p>}
            <div className="ticket-actions">
              {href && <a className="btn on-ticket" href={href}>Voir l’événement</a>}
              {onToggle && open && (booked
                ? <button type="button" className="btn on-ticket" onClick={() => onToggle(event)}>Annuler mon inscription</button>
                : <button type="button" className="btn on-ticket" disabled={event.places === 0} onClick={() => onToggle(event)}>{event.places === 0 ? "Complet" : "Réserver ma place"}</button>)}
              <button type="button" className="link" onClick={() => setFlipped(true)}>Lire les détails</button>
            </div>
          </div>
          <Stub event={event} booked={booked} />
        </div>
        <div className="face face-back" inert={!flipped}>
          <div className="ticket-main">
            <p className="ticket-org">Organisé par <bdi>{event.organisateur}</bdi></p>
            <p>{event.description}</p>
            <div className="ticket-actions"><button type="button" className="btn on-ticket" onClick={() => setFlipped(false)}>Retourner le billet</button></div>
          </div>
        </div>
      </div>
    </article>
  );
}

/** Billet compact : un clic l'amène en grand format. */
export function TicketRow({ event, booked = false, selected = false, onSelect, note }) {
  const open = event.statut === "PUBLIE" && event.end > TODAY;
  return (
    <article className="row" data-tone={open ? TONES[event.categorie] : "off"} data-selected={selected || undefined}>
      <Stub event={event} booked={booked} />
      <div className="row-main">
        <h3><button type="button" aria-pressed={selected} onClick={() => onSelect(event)}>{event.titre}</button></h3>
        <p>{event.lieu}, {hours(event)}</p>
        {note && <p className="row-note">{note}</p>}
      </div>
      <Logo event={event} />
    </article>
  );
}
