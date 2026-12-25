import { useState } from "react";
import { allEvents, clubById, dayKey, daysUntil, past, reasonFor, student, upcoming } from "./data.js";
import { Assistant } from "./Assistant.jsx";
import { DayRuler } from "./DayRuler.jsx";
import { Ticket, TicketRow, ticketState } from "./Ticket.jsx";
import { transition } from "./motion.js";
import { flushSync } from "react-dom";

const ahead = allEvents.filter((event) => !past.includes(event));

export function Dashboard({ booking }) {
  const mine = ahead.filter((event) => booking.has(event));
  const next = mine.find((event) => event.statut === "PUBLIE");
  const [picked, setPicked] = useState(null);
  const shown = ahead.find((event) => event.id === picked) ?? next;
  const pick = (event) => transition(() => flushSync(() => setPicked(event.id)));
  const suggestions = upcoming.filter((event) => !booking.has(event) && event.places > 0).map((event) => ({ event, reason: reasonFor(event) })).sort((a, b) => !!b.reason - !!a.reason).slice(0, 3);
  return (
    <div className="wrap space">
      <header className="page-head">
        <h1>Bonjour {student.prenom}</h1>
        <p>{next ? <>Votre prochain rendez-vous est <strong>{daysUntil(next.date)}</strong>, {next.lieu.toLowerCase()}.</> : "Vous n’avez aucune place réservée. Choisissez un événement ci-dessous."}</p>
      </header>
      <div className="space-top">
        <div className="space-main">
          {shown ? <Ticket key={shown.id} event={shown} booked={booking.has(shown)} onToggle={booking.toggle} />
            : <div className="blank"><h2>Aucun billet pour le moment</h2><a className="btn" href="#/evenements">Voir les événements</a></div>}
          <section aria-labelledby="mes-dates"><h2 id="mes-dates">Vos prochaines semaines</h2><DayRuler events={ahead} days={36} booking={booking} selected={shown && dayKey(shown.date)} onSelect={pick} />
            <p className="legend"><i className="mine" /> Place réservée <i /> Événement ouvert</p></section>
        </div>
        <Assistant title="Assistant" intro="Une question sur vos événements ou les clubs ?" />
      </div>
      <div className="space-bottom">
        <section><h2>Vos billets</h2><div className="rows">
          {mine.length ? mine.map((event) => <TicketRow key={event.id} event={event} booked selected={shown?.id === event.id} onSelect={pick} note={event.statut === "SUSPENDU" ? "Votre inscription est conservée." : undefined} />) : <p>Vos réservations apparaîtront ici.</p>}</div></section>
        <section><h2>Pour vous</h2><div className="rows">
          {suggestions.map(({ event, reason }) => <TicketRow key={event.id} event={event} selected={shown?.id === event.id} onSelect={pick} note={reason ? `Lié à votre intérêt : ${reason}` : `${ticketState(event)} disponibles`} />)}</div></section>
        <section><h2>Mes clubs</h2><ul className="my-clubs">
          {student.clubs.map(({ id, etat }) => <li key={id}><img src={`/${clubById[id].logo}`} alt="" width="52" height="52" /><div><strong dir="auto">{clubById[id].nom}</strong><span>{etat}</span></div></li>)}</ul>
          <a className="link" href="#/clubs">Découvrir d’autres clubs</a></section>
      </div>
    </div>
  );
}
