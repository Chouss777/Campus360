import { useSyncExternalStore } from "react";

const query = window.matchMedia("(prefers-reduced-motion: reduce)");
const subscribe = (notify) => { query.addEventListener("change", notify); return () => query.removeEventListener("change", notify); };
export const useStill = () => useSyncExternalStore(subscribe, () => query.matches);

// Transition de vue native ; changement immédiat si elle est absente ou si l'animation est réduite.
export function transition(update) {
  if (!document.startViewTransition || query.matches) update();
  else document.startViewTransition(update).finished.catch(() => {});
}
