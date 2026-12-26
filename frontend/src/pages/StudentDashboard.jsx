import { useState } from "react";
import { flushSync } from "react-dom";
import { useResource } from "../hooks.js";
import { ResourceState } from "../components.jsx";
import { Assistant } from "../ui/Assistant.jsx";
import { ClubAvatar } from "../ui/ClubAvatar.jsx";
import { DayRuler } from "../campus/DayRuler.jsx";
import { Ticket, TicketRow } from "../campus/Ticket.jsx";
import { byDate, dayKey, daysUntil, matches, placeOf, start, stateOf } from "../campus/events.js";
import { transition } from "../campus/motion.js";
import { useBooking } from "../campus/useBooking.js";

const MEMBERSHIP = { EN_ATTENTE: "Demande en attente", ACCEPTE: "Membre", REFUSE: "Demande refusée" };

export function StudentDashboard({ user }) {
  const events = useResource("/events"), clubs = useResource("/clubs"), memberships = useResource("/me/memberships");
  const booking = useBooking(user, events.reload);
  const [picked, setPicked] = useState(null);

  // Les inscriptions portent aussi les événements suspendus ou annulés, absents du catalogue public.
  const mine = (booking.registrations.data || []).filter((item) => item.statut === "CONFIRMEE" && item.evenement && !item.evenement.passe).map((item) => item.evenement).sort(byDate);
  const open = (events.data || []).filter((event) => !event.passe).sort(byDate);
  const ahead = [...open, ...mine.filter((event) => !open.some((item) => item.id === event.id))].sort(byDate);
  const next = mine.find((event) => event.statut === "PUBLIE");
  const shown = ahead.find((event) => event.id === picked) ?? next ?? null;
  const others = mine.filter((event) => event !== shown);
  const pick = (event) => {
    transition(() => flushSync(() => setPicked(event.id)));
    document.getElementById("mon-billet").scrollIntoView({ block: "nearest" });
  };
  const interests = (user.profile?.centresInteret || []).filter((item) => item.trim());
  const suggestions = open.filter((event) => !booking.of(event) && event.placesRestantes > 0)
    .map((event) => ({ event, reason: interests.find((interest) => matches(event, interest)) }))
    .sort((a, b) => !!b.reason - !!a.reason).slice(0, 3);
  const loading = { loading: events.loading || booking.registrations.loading, error: events.error || booking.registrations.error, reload: () => { events.reload(); booking.registrations.reload(); } };
  // Après une réservation, les listes se rechargent : on garde la page affichée.
  const [seen, setSeen] = useState(false);
  if (!seen && events.data && booking.registrations.data) setSeen(true);

  return (
    <div className="v2 wrap space">
      <header className="page-head">
        <h1>Bonjour {user.prenom}</h1>
        {!loading.loading && !loading.error && <p>{next ? <>Votre prochain rendez-vous est <strong>{daysUntil(start(next))}</strong>, {placeOf(next).toLowerCase()}.</> : "Vous n’avez aucune place réservée. Choisissez un événement ci-dessous."}</p>}
      </header>
      <ResourceState resource={seen && !loading.error ? { loading: false } : loading}>
        <div className="space-top">
          <div className="space-main">
            <div id="mon-billet">
              {shown ? <Ticket key={shown.id} event={shown} clubs={clubs.data} booking={booking} />
                : <div className="blank"><h2>Aucun billet pour le moment</h2><p>Votre prochaine réservation s’affichera ici.</p><a className="btn" href="#/events">Voir les événements</a></div>}
            </div>
            <section aria-labelledby="mes-dates"><h2 id="mes-dates">Vos prochaines semaines</h2>
              <DayRuler events={ahead} isMine={(event) => !!booking.of(event)} selected={shown && dayKey(start(shown))} onSelect={pick} />
              <p className="legend"><i className="mine" /> Place réservée <i /> Événement ouvert</p></section>
          </div>
          <Assistant inline />
        </div>
        <div className="space-bottom">
          <section><h2>{others.length < mine.length ? "Vos autres billets" : "Vos billets"}</h2><div className="slips">
            {others.length ? others.map((event) => <TicketRow key={event.id} event={event} clubs={clubs.data} booked onSelect={pick} note={event.statut === "SUSPENDU" ? "Votre inscription est conservée." : undefined} />) : <p>{mine.length ? "Aucune autre réservation pour le moment." : "Vos réservations apparaîtront ici."}</p>}</div>
            <a className="link" href="#/registrations">Toutes mes inscriptions</a></section>
          <section><h2>Pour vous</h2><div className="slips">
            {suggestions.length ? suggestions.map(({ event, reason }) => <TicketRow key={event.id} event={event} clubs={clubs.data} selected={shown?.id === event.id} onSelect={pick} note={reason ? `Lié à votre intérêt : ${reason}` : `${stateOf(event)} disponibles`} />) : <p>Rien de nouveau pour le moment.</p>}</div>
            <a className="link" href="#/profile">{interests.length ? "Modifier mes centres d’intérêt" : "Ajouter mes centres d’intérêt"}</a></section>
          <section><h2>Mes clubs</h2>
            <ResourceState resource={memberships}>
              {memberships.data?.length ? <ul className="my-clubs">
                {memberships.data.map((item) => <li key={item.id}><span className="club-mark"><ClubAvatar club={clubs.data?.find((club) => club.id === item.clubId) || {}} /></span><div><strong dir="auto">{item.nomClub}</strong><span>{MEMBERSHIP[item.statut]}</span></div></li>)}</ul> : <p>Vous n’avez pas encore rejoint de club.</p>}
            </ResourceState>
            <a className="link" href="#/clubs">Découvrir les clubs</a></section>
        </div>
      </ResourceState>
    </div>
  );
}
