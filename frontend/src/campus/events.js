// Lecture des événements de l'API pour l'affichage : dates du campus, salles, recherche.
export const ROOMS = { info: "Salle informatique", amph: "Amphithéâtre", poly: "Espace polyvalent" };

const fold = (text) => " " + String(text ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
// Le lieu est un texte libre : une salle inconnue de la maquette renvoie undefined.
export const roomOf = (event) => Object.keys(ROOMS).find((key) => fold(event.lieu).startsWith(fold(ROOMS[key])));
export const placeOf = (event) => ROOMS[roomOf(event)] || event.lieu;
export const matches = (event, query) => fold(`${event.titre} ${event.description} ${event.organisateur} ${event.categorie}`).includes(fold(query));

const campusNow = () => new Date(new Date().toLocaleString("sv", { timeZone: "Africa/Casablanca" }).replace(" ", "T"));
// Les champs « Campus » sont l'heure locale de Khouribga : on les lit tels quels, quel que soit le fuseau du visiteur.
export const start = (event) => new Date(event.dateHeureDebutCampus || event.dateHeureDebut);
export const end = (event) => new Date(event.dateHeureFinCampus || event.dateHeureFin);
export const byDate = (a, b) => start(a) - start(b);

export const dayKey = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
const format = (options) => { const f = new Intl.DateTimeFormat("fr-FR", options); return (date) => f.format(date); };
export const dayNumber = format({ day: "2-digit" });
export const shortMonth = format({ month: "short" });
export const shortWeekday = format({ weekday: "short" });
export const longDate = format({ weekday: "long", day: "numeric", month: "long" });
export const monthYear = format({ month: "long", year: "numeric" });
const clock = format({ hour: "2-digit", minute: "2-digit" });
export function hours(event) {
  const from = start(event), to = end(event), days = daysBetween(from, to);
  return `${clock(from)} à ${clock(to)}${days === 0 ? "" : days === 1 ? " le lendemain" : ` le ${longDate(to)}`}`;
}
const midnight = (date) => new Date(date).setHours(0, 0, 0, 0);
const daysBetween = (from, to) => Math.round((midnight(to) - midnight(from)) / 864e5);
export const today = campusNow;
export function daysUntil(date) {
  const days = daysBetween(campusNow(), date);
  return days <= 0 ? "aujourd’hui" : days === 1 ? "demain" : `dans ${days} jours`;
}
export function stateOf(event, booked) {
  if (event.statut === "SUSPENDU") return "Suspendu";
  if (event.statut === "ANNULE") return "Annulé";
  if (event.passe) return "Terminé";
  if (booked) return "Place réservée";
  return event.placesRestantes === 0 ? "Complet" : `${event.placesRestantes} place${event.placesRestantes > 1 ? "s" : ""}`;
}
export const isOpen = (event) => event.statut === "PUBLIE" && !event.passe;
