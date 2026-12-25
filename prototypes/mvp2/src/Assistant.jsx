import { useEffect, useRef, useState } from "react";
import { TODAY, clubById, daysUntil, hours, longDate, matches, upcoming } from "./data.js";
import { Icon } from "./Shell.jsx";

const soon = upcoming.filter((event) => event.date - TODAY < 7 * 864e5);
const forum = upcoming.find((event) => matches(event, "stages"));
const Go = ({ event }) => <a href={`#/evenements?e=${event.id}`}>{event.titre}</a>;
// Réponses écrites à l'avance à partir des données de démonstration : aucun appel à l'IA.
const SCRIPT = [
  ["Qu’est-ce qu’il y a cette semaine ?", /semaine|simana/i, <>{soon.map((e) => <span key={e.id}><Go event={e} />, {longDate(e.date)}, {hours(e)}. </span>)}</>],
  ["Un événement pour trouver un stage ?", /stage|cv|emploi/i, <><Go event={forum} /> a lieu {daysUntil(forum.date)}, {forum.lieu.toLowerCase()}. Il reste {forum.places} places.</>],
  ["Quel club fait du théâtre ?", /th[eé][aâ]tre|club/i, <><bdi>{clubById.khachaba.nom}</bdi>. Le club ouvre une répétition le 7 janvier, <Go event={upcoming.find((e) => e.id === "f1")} />.</>],
];

export function Assistant({ title, intro, starter }) {
  const [log, setLog] = useState(() => (starter ? [{ q: SCRIPT[0][0], a: SCRIPT[0][2] }] : [{ a: "Bonjour. Écrivez votre question ou choisissez un exemple." }]));
  const [busy, setBusy] = useState(false);
  const list = useRef(null), timer = useRef(0);
  useEffect(() => { list.current.scrollTop = list.current.scrollHeight; }, [log]);
  useEffect(() => () => clearTimeout(timer.current), []);
  function ask(q) {
    if (busy) return;
    const answer = SCRIPT.find(([, pattern]) => pattern.test(q))?.[2] ?? "Ce prototype ne connaît que les questions proposées. Le vrai assistant répond librement.";
    setBusy(true);
    setLog((l) => [...l, { q, a: null }]);
    timer.current = setTimeout(() => { setLog((l) => [...l.slice(0, -1), { q, a: answer }]); setBusy(false); }, 650);
  }
  return (
    <section className="assistant" aria-label="Assistant Campus360">
      <h2>{title}</h2>
      <p>{intro}</p>
      <div className="chat" ref={list} aria-live="polite" tabIndex={0} role="group" aria-label="Conversation">
        {log.map(({ q, a }, i) => <div key={i}>{q && <p className="me">{q}</p>}{a ? <p className="ai">{a}</p> : <p className="ai wait">Recherche en cours…</p>}</div>)}
      </div>
      <div className="chips">{SCRIPT.filter(([q]) => !log.some((l) => l.q === q)).map(([q]) => <button key={q} type="button" onClick={() => ask(q)}>{q}</button>)}</div>
      <form onSubmit={(e) => { e.preventDefault(); const field = e.currentTarget.elements.q; if (field.value.trim()) { ask(field.value.trim()); field.value = ""; } }}>
        <input name="q" maxLength={200} autoComplete="off" placeholder="Posez votre question" aria-label="Votre question" />
        <button type="submit" className="btn" aria-label="Envoyer"><Icon name="send" /></button>
      </form>
    </section>
  );
}
