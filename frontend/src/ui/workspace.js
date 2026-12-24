import { useState } from "react";

// Shared labels, formatting and state for the administration and club workspaces.

export const ROLE_LABELS = {
  ETUDIANT: "Étudiant",
  ANNONCEUR: "Annonceur",
  ADMINISTRATEUR: "Administrateur",
};

export const ROLE_DESCRIPTIONS = {
  ETUDIANT:
    "Accède au catalogue, s’inscrit aux événements et rejoint des clubs. Peut être désigné responsable d’un club.",
  ANNONCEUR:
    "Publie des événements au nom d’un organisme universitaire ou partenaire.",
  ADMINISTRATEUR:
    "Gère les comptes, les clubs, la modération des événements et les statistiques.",
};

export function formatDay(value) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("fr-MA", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Africa/Casablanca",
  }).format(new Date(value));
}

const CLUB_KEY = "campus360:managed-club";

/** The club a responsible is working on, shared by the dashboard, the club sheet and the members page. */
export function useSelectedClub(clubs) {
  const [selected, setSelected] = useState(() => {
    try {
      return sessionStorage.getItem(CLUB_KEY) || "";
    } catch {
      return "";
    }
  });
  const current =
    clubs.find((club) => club.id === selected)?.id || clubs[0]?.id || "";
  function choose(id) {
    setSelected(id);
    try {
      sessionStorage.setItem(CLUB_KEY, id);
    } catch {
      // Storage may be unavailable; the choice still applies to this page.
    }
  }
  return [current, choose];
}
