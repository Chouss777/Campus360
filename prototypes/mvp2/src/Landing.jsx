import { useCallback, useEffect, useRef, useState } from "react";
import { ROOMS, clubs, dayNumber, daysUntil, roomOf, shortMonth, upcoming } from "./data.js";
import { Assistant } from "./Assistant.jsx";
import { CampusStage } from "./Campus.jsx";
import { Ticket } from "./Ticket.jsx";
import { useStill } from "./motion.js";

const tour = ["e7", "e8", "e9", "e10"].map((id) => upcoming.find((event) => event.id === id));
const counts = Object.groupBy(upcoming, roomOf);
const plural = (n) => `${n} événement${n > 1 ? "s" : ""}`;

export function Landing() {
  const still = useStill();
  const scene = useRef(null), steps = useRef([]);
  const [step, setStep] = useState(0);
  const [hint, setHint] = useState(null);

  // Progression fractionnaire : quel arrêt est au centre de la zone de lecture.
  const sync = useCallback(() => {
    const line = window.innerHeight * (window.innerWidth < 900 ? 0.72 : 0.52);
    const centers = steps.current.map((el) => { const r = el.getBoundingClientRect(); return r.top + r.height / 2; });
    let t = centers.length - 1;
    for (let i = 0; i < centers.length - 1; i++) if (line < centers[i + 1]) { t = i + Math.max(0, (line - centers[i]) / (centers[i + 1] - centers[i])); break; }
    scene.current?.setProgress(t);
    setStep(Math.round(t));
  }, []);
  useEffect(() => {
    sync();
    window.addEventListener("scroll", sync, { passive: true }); window.addEventListener("resize", sync);
    return () => { window.removeEventListener("scroll", sync); window.removeEventListener("resize", sync); };
  }, [sync]);

  const go = (i) => steps.current[i].scrollIntoView({ block: "center", behavior: still ? "auto" : "smooth" });
  const event = tour[step - 1];
  const rooms = hint ? [hint] : event ? [roomOf(event)] : step === 0 ? Object.keys(counts) : [];
  const labels = event
    ? [{ room: roomOf(event), detail: daysUntil(event.date), onClick: () => go(step) }]
    : step === 0 ? Object.keys(ROOMS).filter((room) => counts[room]).map((room) => ({ room, detail: plural(counts[room].length), onClick: () => { window.location.hash = `/evenements?salle=${room}`; } })) : [];
  const ref = (i) => (el) => { if (el) steps.current[i] = el; };

  return (
    <>
      <section className="tour">
        <div className="hero step" ref={ref(0)}>
          <h1>Faites le tour de votre campus.</h1>
          <p>Les événements, les ateliers et les clubs de la FPK Khouribga. Réservez votre place avec votre adresse universitaire.</p>
          <div className="actions"><a className="btn big" href="#/evenements">Voir les événements</a><a className="link" href="#/clubs">Découvrir les clubs</a></div>
        </div>
        <div className="stage-wrap"><CampusStage api={scene} rooms={rooms} hour={event ? event.date.getHours() : 15} labels={labels} onReady={sync} /></div>
        <nav className="rail" aria-label="Prochaines dates">
          {tour.map((e, i) => (
            <button key={e.id} type="button" onClick={() => go(i + 1)} onPointerEnter={() => setHint(roomOf(e))} onPointerLeave={() => setHint(null)} onFocus={() => setHint(roomOf(e))} onBlur={() => setHint(null)}>
              <strong>{dayNumber(e.date)}</strong> <span>{shortMonth(e.date)}</span><em>{e.titre}</em>
            </button>
          ))}
        </nav>
        <div className="steps">
          {tour.map((e, i) => <div className="step" key={e.id} ref={ref(i + 1)}><Ticket event={e} href={`#/evenements?e=${e.id}`} /></div>)}
          <div className="step step-clubs" ref={ref(5)}><h2>{clubs.length} clubs gravitent autour de la faculté.</h2><p>Technologie, théâtre, arts, entrepreneuriat social. Chacun est tenu par des étudiants.</p><a className="btn big" href="#/clubs">Choisir un club</a></div>
        </div>
      </section>
      <Clubs />
      <div className="band"><div className="wrap split"><Assistant starter title="Demandez-lui votre semaine." intro="L’assistant cherche dans les événements et les clubs de la plateforme. Voici un exemple de conversation." /><FirstTicket /></div></div>
      <footer className="footer wrap"><img src="/logo.webp" alt="Campus360" width="110" height="78" loading="lazy" /><p>La plateforme de la vie étudiante de l’USMS.</p><a href="https://campus360.space">Voir le site actuel</a></footer>
    </>
  );
}

function Clubs() {
  const [id, setId] = useState(clubs[0].id);
  const club = clubs.find((c) => c.id === id);
  const next = upcoming.find((event) => event.club === id);
  return (
    <section className="clubs wrap" id="clubs">
      <h2>Trouvez votre club</h2>
      <div className="clubs-grid">
        <div className="club-wall" role="group" aria-label="Clubs">
          {clubs.map((c) => <button key={c.id} type="button" aria-pressed={c.id === id} aria-label={c.nom} onClick={() => setId(c.id)}><img src={`/${c.logo}`} alt="" loading="lazy" /></button>)}
        </div>
        <article className="club" key={id} aria-live="polite">
          <h3 dir="auto">{club.nom}</h3>
          <p className="club-cat">{club.categorie}</p>
          <p>{club.description}</p>
          {next ? <a className="club-next" href={`#/evenements?e=${next.id}`}><strong>{next.titre}</strong><span>{dayNumber(next.date)} {shortMonth(next.date)}, {next.lieu}</span></a> : <p className="club-next">Aucun événement à venir pour ce club.</p>}
        </article>
      </div>
    </section>
  );
}

const FirstTicket = () => (
  <section className="first">
    <h2>Votre première place en trois étapes</h2>
    <ol>
      <li><div aria-hidden="true" className="demo-field">prenom.nom@usms.ac.ma</div><p>Créez un compte avec votre adresse universitaire.</p></li>
      <li><div aria-hidden="true" className="demo-code">{[..."482107"].map((n, i) => <b key={i}>{n}</b>)}</div><p>Entrez le code reçu par e-mail.</p></li>
      <li><div aria-hidden="true" className="demo-stub"><strong>31</strong>déc.</div><p>Réservez. Le billet apparaît dans votre espace.</p></li>
    </ol>
    <a className="btn big" href="#/espace">Créer un compte</a>
  </section>
);
