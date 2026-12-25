import { useRef, useState } from "react";
import { Action } from "../components.jsx";
import { dayNumber, hours, isOpen, longDate, placeOf, shortMonth, start, stateOf } from "./events.js";

const TONES = { technologie: "violet", culture: "deep", "théâtre": "deep", arts: "deep", "entrepreneuriat social": "lavender", campus: "white" };
const toneOf = (event) => (isOpen(event) ? TONES[event.categorie?.toLowerCase()] || "violet" : "off");

const Mark = ({ event, clubs }) => {
  const logo = clubs?.find((club) => club.id === event.clubId)?.logoUrl;
  return logo ? <img className="club-mark" src={logo} alt="" width="52" height="52" loading="lazy" /> : <span className="club-mark" aria-hidden="true">{(event.organisateur || "FPK").trim()[0]}</span>;
};
export const Stub = ({ event, booked = false }) => (
  <div className="stub" data-tone={toneOf(event)}><strong>{dayNumber(start(event))}</strong><span>{shortMonth(start(event))}</span><em>{stateOf(event, booked)}</em></div>
);

export function BookingButton({ event, booking }) {
  if (!booking.ready || !isOpen(event)) return null;
  return booking.of(event) ? (
    <Action key="cancel" className="btn on-ticket" confirm="Annuler votre inscription à cet événement ?" success="Inscription annulée." onClick={() => booking.cancel(event)}>Annuler mon inscription</Action>
  ) : (
    <Action key="book" className="btn on-ticket" disabled={event.placesRestantes === 0}
      success={booking.registrations.data ? "Inscription confirmée ! Un e-mail de confirmation vous a été envoyé." : ""}
      onClick={() => booking.register(event)}>{event.placesRestantes === 0 ? "Complet" : "Réserver ma place"}</Action>
  );
}

/** Grand billet : s'incline sous le curseur, se retourne, et sa souche se détache une fois la place réservée. */
export function Ticket({ event, clubs, booking, booked = !!booking?.of(event), link = true, actions, heading: Heading = "h2" }) {
  const root = useRef(null);
  const [flipped, setFlipped] = useState(false);
  const tilt = (e) => {
    if (e.pointerType !== "mouse") return;
    const r = root.current.getBoundingClientRect();
    root.current.style.setProperty("--ry", `${((e.clientX - r.left) / r.width - 0.5) * 9}deg`);
    root.current.style.setProperty("--rx", `${(0.5 - (e.clientY - r.top) / r.height) * 7}deg`);
  };
  const rest = () => { root.current.style.setProperty("--ry", "0deg"); root.current.style.setProperty("--rx", "0deg"); };
  return (
    <article ref={root} className="ticket" data-tone={toneOf(event)} data-booked={booked || undefined} data-flipped={flipped || undefined} onPointerMove={tilt} onPointerLeave={rest}>
      <div className="ticket-body">
        <div className="face" inert={flipped}>
          <div className="ticket-main">
            <Mark event={event} clubs={clubs} />
            <Heading className="ticket-title">{event.titre}</Heading>
            <p>{placeOf(event)}<br />{longDate(start(event))}, {hours(event)}</p>
            {event.statut === "SUSPENDU" && <p className="ticket-note">Événement temporairement suspendu. Votre inscription est conservée.</p>}
            {event.statut === "ANNULE" && <p className="ticket-note">Événement annulé par l’organisation.</p>}
            <div className="ticket-actions">
              {booking && <BookingButton event={event} booking={booking} />}
              {actions}
              {link && event.statut === "PUBLIE" && <a className={booking?.ready && isOpen(event) ? "link" : "btn on-ticket"} href={`#/events/${event.id}`}>Voir l’événement</a>}
              {link && <button type="button" className="link" onClick={() => setFlipped(true)}>Lire le résumé</button>}
            </div>
          </div>
          <Stub event={event} booked={booked} />
        </div>
        {link && (
          <div className="face face-back" inert={!flipped}>
            <div className="ticket-main">
              <p className="ticket-org">Organisé par <bdi>{event.organisateur}</bdi></p>
              <p className="ticket-summary">{event.description || "Aucune description renseignée."}</p>
              <div className="ticket-actions"><button type="button" className="btn on-ticket" onClick={() => setFlipped(false)}>Retourner le billet</button></div>
            </div>
          </div>
        )}
      </div>
    </article>
  );
}

/** Billet compact : un lien vers l'événement, ou un bouton qui l'amène en grand format. */
export function TicketRow({ event, clubs, booked = false, selected = false, onSelect, note, heading: Heading = "h3" }) {
  return (
    <article className="slip" data-selected={selected || undefined}>
      <Stub event={event} booked={booked} />
      <div className="slip-main">
        <Heading>{onSelect
          ? <button type="button" aria-pressed={selected} onClick={() => onSelect(event)}>{event.titre}</button>
          : event.statut === "PUBLIE" ? <a href={`#/events/${event.id}`}>{event.titre}</a> : event.titre}</Heading>
        <p>{placeOf(event)}, {hours(event)}</p>
        {note && <p className="slip-note">{note}</p>}
      </div>
      <Mark event={event} clubs={clubs} />
    </article>
  );
}
