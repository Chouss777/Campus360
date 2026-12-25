import { useCallback, useEffect, useRef, useState } from "react";
import { useResource } from "../hooks.js";
import { ResourceState } from "../components.jsx";
import { ClubAvatar } from "../ui/ClubAvatar.jsx";
import { CampusStage } from "../campus/Campus.jsx";
import { Ticket } from "../campus/Ticket.jsx";
import { ROOMS, byDate, dayKey, dayNumber, daysUntil, hours, longDate, matches, placeOf, roomOf, shortMonth, start, today } from "../campus/events.js";
import { useStill } from "../campus/motion.js";

const plural = (n) => `${n} événement${n > 1 ? "s" : ""}`;

export function Home({ user }) {
  const still = useStill();
  const resource = useResource("/events"), clubResource = useResource("/clubs");
  const clubs = clubResource.data || [];
  const upcoming = (resource.data || []).filter((event) => !event.passe).sort(byDate);
  const tour = upcoming.slice(0, 4);
  const counts = {};
  for (const event of upcoming) if (roomOf(event)) counts[roomOf(event)] = (counts[roomOf(event)] || 0) + 1;

  const scene = useRef(null), root = useRef(null);
  const [step, setStep] = useState(0);
  const [hint, setHint] = useState(null);
  const last = tour.length + 1;

  // Quel arrêt est au centre de la zone de lecture. La maquette a 6 arrêts : ouverture, 4 événements, clubs.
  const sync = useCallback(() => {
    const line = window.innerHeight * (window.innerWidth <= 900 ? 0.72 : 0.52);
    const centers = [...root.current.querySelectorAll(".step")].map((el) => { const r = el.getBoundingClientRect(); return r.top + r.height / 2; });
    const stop = (i) => (i === last ? 5 : i);
    let at = last, t = 5;
    for (let i = 0; i < last; i++) if (line < centers[i + 1]) {
      const part = Math.max(0, (line - centers[i]) / (centers[i + 1] - centers[i]));
      at = i + part; t = stop(i) + (stop(i + 1) - stop(i)) * part; break;
    }
    scene.current?.setProgress(t);
    setStep(Math.round(at));
  }, [last]);
  useEffect(() => {
    sync();
    window.addEventListener("scroll", sync, { passive: true });
    window.addEventListener("resize", sync);
    return () => { window.removeEventListener("scroll", sync); window.removeEventListener("resize", sync); };
  }, [sync]);

  const go = (i) => root.current.querySelectorAll(".step")[i].scrollIntoView({ block: "center", behavior: still ? "auto" : "smooth" });
  const event = tour[step - 1], room = event && roomOf(event);
  const rooms = hint ? [hint] : event ? [room].filter(Boolean) : step === 0 ? Object.keys(counts) : [];
  const labels = event
    ? room ? [{ room, detail: daysUntil(start(event)), onClick: () => go(step) }] : []
    : step === 0 ? Object.keys(ROOMS).filter((key) => counts[key]).map((key) => ({ room: key, detail: plural(counts[key]), onClick: () => { window.location.hash = `/events?salle=${key}`; } })) : [];
  const logos = clubResource.loading ? null : clubs.map((club) => club.logoUrl).filter(Boolean).join("|");

  return (
    <div className="v2">
      <section className="tour" ref={root}>
        <div className="hero step">
          <h1>Faites le tour de votre campus.</h1>
          <p>Les événements, les ateliers et les clubs de la FPK Khouribga. Réservez votre place avec votre adresse universitaire.</p>
          <div className="actions"><a className="btn big" href="#/events">Voir les événements</a><a className="link" href="#/clubs">Découvrir les clubs</a></div>
        </div>
        <div className="stage-wrap"><CampusStage api={scene} logos={logos} rooms={rooms} hour={event ? start(event).getHours() : 15} labels={labels} onReady={sync} /></div>
        <div className="rail">
          <ResourceState resource={resource}>
            {tour.length ? (
              <nav aria-label="Prochaines dates">
                {tour.map((e, i) => (
                  <button key={e.id} type="button" onClick={() => go(i + 1)} onPointerEnter={() => setHint(roomOf(e))} onPointerLeave={() => setHint(null)} onFocus={() => setHint(roomOf(e))} onBlur={() => setHint(null)}>
                    <strong>{dayNumber(start(e))}</strong> <span>{shortMonth(start(e))}</span><em>{e.titre}</em>
                  </button>
                ))}
              </nav>
            ) : <p className="rail-empty">Aucun événement à venir pour le moment. Les clubs, eux, restent ouverts.</p>}
          </ResourceState>
        </div>
        <div className="steps">
          {tour.map((e) => <div className="step" key={e.id}><Ticket event={e} clubs={clubs} /></div>)}
          <div className="step step-clubs">
            <h2>{clubs.length > 1 ? `${clubs.length} clubs gravitent autour de la faculté.` : "Les clubs gravitent autour de la faculté."}</h2>
            <p>Chacun est tenu par des étudiants. Demandez à rejoindre le vôtre.</p>
            <a className="btn big" href="#/clubs">Choisir un club</a>
          </div>
        </div>
      </section>
      <ResourceState resource={clubResource} loadingLabel="Chargement des clubs…" errorLabel="Impossible de charger les clubs.">
        {clubs.length > 0 && <ClubWall clubs={clubs} upcoming={upcoming} />}
      </ResourceState>
      {!user && <div className="band"><div className="wrap split"><AssistantExample events={upcoming} clubs={clubs} /><FirstTicket next={upcoming[0]} /></div></div>}
    </div>
  );
}

function ClubWall({ clubs, upcoming }) {
  const [id, setId] = useState(clubs[0].id);
  const club = clubs.find((item) => item.id === id) || clubs[0];
  const next = upcoming.find((event) => event.clubId === club.id);
  return (
    <section className="clubs wrap" aria-labelledby="club-wall-title">
      <h2 id="club-wall-title">Trouvez votre club</h2>
      <div className="clubs-grid">
        <div className="club-wall" role="group" aria-label="Clubs">
          {clubs.slice(0, 7).map((c) => <button key={c.id} type="button" aria-pressed={c.id === club.id} aria-label={c.nomClub} onClick={() => setId(c.id)}><ClubAvatar club={c} size={44} /></button>)}
        </div>
        <article className="club" key={club.id} aria-live="polite">
          <h3 dir="auto">{club.nomClub}</h3>
          <p className="club-cat">{club.categorie}</p>
          <p className="club-text">{club.description}</p>
          <a className="link" href={`#/clubs/${club.id}`}>Voir la page du club</a>
          {next ? <a className="club-next" href={`#/events/${next.id}`}><strong>{next.titre}</strong><span>{dayNumber(start(next))} {shortMonth(start(next))}, {placeOf(next)}</span></a> : <p className="club-next">Aucun événement à venir pour ce club.</p>}
        </article>
      </div>
    </section>
  );
}

// Exemple pour les visiteurs : réponses composées avec les données publiques. Le vrai assistant demande un compte.
function AssistantExample({ events, clubs }) {
  const week = events.filter((event) => start(event) - today() < 7 * 864e5);
  const job = events.find((event) => matches(event, "stage"));
  const stage = clubs.find((club) => /th[ée][âa]tre/i.test(club.categorie));
  const link = (event) => <a href={`#/events/${event.id}`}>{event.titre}</a>;
  const script = [
    ["Qu’est-ce qu’il y a cette semaine ?", week.length ? week.map((event) => <span key={event.id}>{link(event)}, {longDate(start(event))}, {hours(event)}. </span>) : "Rien cette semaine. Le prochain rendez-vous apparaît dans la page Événements."],
    job && ["Un événement pour trouver un stage ?", <>{link(job)} a lieu {daysUntil(start(job))}, {placeOf(job).toLowerCase()}.</>],
    stage && ["Quel club fait du théâtre ?", <a href={`#/clubs/${stage.id}`}><bdi>{stage.nomClub}</bdi></a>],
  ].filter(Boolean);
  const [asked, setAsked] = useState([0]);
  return (
    <section className="example" aria-labelledby="example-title">
      <h2 id="example-title">Demandez-lui votre semaine.</h2>
      <p>L’assistant cherche dans les événements et les clubs de la plateforme. Voici un exemple ; connectez-vous pour poser vos questions.</p>
      <div className="chat" aria-live="polite">
        {asked.filter((i) => script[i]).map((i) => <div key={i}><p className="me">{script[i][0]}</p><p className="ai">{script[i][1]}</p></div>)}
      </div>
      <div className="chips">{script.map(([q], i) => !asked.includes(i) && <button key={q} type="button" onClick={() => setAsked([...asked, i])}>{q}</button>)}</div>
    </section>
  );
}

const FirstTicket = ({ next }) => {
  const day = next ? start(next) : today();
  return (
    <section className="first" aria-labelledby="first-title">
      <h2 id="first-title">Votre première place en trois étapes</h2>
      <ol>
        <li><div aria-hidden="true" className="demo-field">prenom.nom@usms.ac.ma</div><p>Créez un compte avec votre adresse universitaire.</p></li>
        <li><div aria-hidden="true" className="demo-code">{[..."482107"].map((n, i) => <b key={i}>{n}</b>)}</div><p>Entrez le code reçu par e-mail.</p></li>
        <li><div aria-hidden="true" className="demo-stub" key={dayKey(day)}><strong>{dayNumber(day)}</strong>{shortMonth(day)}</div><p>Réservez. Le billet apparaît dans votre espace.</p></li>
      </ol>
      <a className="btn big" href="#/register">Créer un compte</a>
    </section>
  );
};
