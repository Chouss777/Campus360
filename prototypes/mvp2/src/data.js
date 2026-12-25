// Données de démonstration : instantané du contenu public, plus des ajouts fictifs. Aucun appel réseau.
import snapshot from "./snapshot.json";

// Date figée pour que la démonstration reste identique quel que soit le jour.
export const TODAY = new Date(2026, 11, 25, 9, 0);

export const clubs = snapshot.clubs;
export const clubById = Object.fromEntries(clubs.map((club) => [club.id, club]));

const fictifs = [
  { id: "f1", titre: "Répétition ouverte : théâtre universitaire", description: "La troupe ouvre les portes de sa répétition. Venez regarder, poser vos questions ou essayer une scène.", categorie: "Culture", debut: "2027-01-07T16:00", fin: "2027-01-07T18:00", lieu: "Espace polyvalent", capacite: 40, places: 6, club: "khachaba", organisateur: clubById.khachaba.nom, statut: "PUBLIE" },
  { id: "f2", titre: "Exposition des étudiants en arts", description: "Dessins, photographies et affiches réalisés par les membres du club pendant le semestre.", categorie: "Culture", debut: "2027-01-28T10:00", fin: "2027-01-28T17:00", lieu: "Espace polyvalent", capacite: 60, places: 0, club: "arts", organisateur: clubById.arts.nom, statut: "PUBLIE" },
  { id: "f3", titre: "Collecte solidaire d’hiver", description: "Tri et distribution de vêtements avec les bénévoles du club.", categorie: "Entrepreneuriat social", debut: "2027-01-05T14:00", fin: "2027-01-05T17:00", lieu: "Espace polyvalent", capacite: 25, places: 12, club: "jlm", organisateur: clubById.jlm.nom, statut: "SUSPENDU" },
];

export const allEvents = [...snapshot.events, ...fictifs]
  .map((event) => ({ ...event, date: new Date(event.debut), end: new Date(event.fin) }))
  .sort((a, b) => a.date - b.date);
export const upcoming = allEvents.filter((event) => event.end > TODAY && event.statut === "PUBLIE");
export const past = allEvents.filter((event) => event.end <= TODAY).reverse();

export const student = { prenom: "Yasmine", initiales: "YA", interets: ["web", "stages", "théâtre"], clubs: [{ id: "alkhawarizmi", etat: "Membre" }, { id: "khachaba", etat: "Membre" }, { id: "arts", etat: "Demande en attente" }] };
export const initialBookings = ["e7", "e10", "f3"];

export const ROOMS = { info: "Salle informatique", amph: "Amphithéâtre", poly: "Espace polyvalent" };
export const roomOf = (event) => Object.keys(ROOMS).find((key) => ROOMS[key] === event.lieu);

// Recherche par début de mot : « théâtre » ne doit pas trouver « amphithéâtre ».
const fold = (text) => " " + text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
export const matches = (event, query) => fold(`${event.titre} ${event.description} ${event.organisateur} ${event.lieu}`).includes(fold(query));
export const reasonFor = (event) => student.interets.find((interest) => matches(event, interest));

export const sameDay = (a, b) => a.toDateString() === b.toDateString();
export const dayKey = (date) => `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
const format = (options) => { const f = new Intl.DateTimeFormat("fr-FR", options); return (date) => f.format(date); };
export const dayNumber = format({ day: "2-digit" });
export const shortMonth = format({ month: "short" });
export const shortWeekday = format({ weekday: "short" });
export const longDate = format({ weekday: "long", day: "numeric", month: "long" });
export const monthYear = format({ month: "long", year: "numeric" });
const clock = format({ hour: "2-digit", minute: "2-digit" });
export const hours = (event) => `${clock(event.date)} à ${clock(event.end)}${sameDay(event.date, event.end) ? "" : " le lendemain"}`;
export function daysUntil(date) {
  const days = Math.round((new Date(date).setHours(0, 0, 0, 0) - new Date(TODAY).setHours(0, 0, 0, 0)) / 864e5);
  return days === 0 ? "aujourd’hui" : days === 1 ? "demain" : `dans ${days} jours`;
}
export const seats = (event) => event.places === 0 ? "Complet" : `${event.places} place${event.places > 1 ? "s" : ""}`;
