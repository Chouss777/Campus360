import { api, navigate } from "../api.js";
import { useResource } from "../hooks.js";

// Inscriptions de l'étudiant connecté. Mêmes appels API que la page de détail.
export function useBooking(user, onChanged) {
  const student = user?.role === "ETUDIANT";
  const registrations = useResource(student ? "/me/registrations" : null);
  const of = (event) => registrations.data?.find((item) => item.evenementId === event.id && item.statut === "CONFIRMEE");
  const refresh = () => { registrations.reload(); onChanged?.(); };
  return {
    registrations,
    of,
    // Rien n'est proposé tant qu'on ne sait pas si la place est déjà réservée.
    ready: !user || (student && !!registrations.data),
    async register(event) {
      if (!user) {
        sessionStorage.setItem("campus360:returnTo", `/events/${event.id}`);
        return navigate("/login");
      }
      await api(`/events/${event.id}/registrations`, { method: "POST" });
      refresh();
    },
    async cancel(event) {
      await api(`/me/registrations/${of(event).id}`, { method: "DELETE" });
      refresh();
    },
  };
}
