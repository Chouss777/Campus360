import { useEffect, useState } from "react";
import { Icon } from "./Icons.jsx";

let counter = 0;

export function Toaster() {
  const [items, setItems] = useState([]);
  useEffect(() => {
    function show(event) {
      const id = ++counter;
      setItems((current) => [...current.slice(-3), { id, ...event.detail }]);
      setTimeout(() => setItems((current) => current.filter((item) => item.id !== id)), event.detail.type === "error" ? 6000 : 4000);
    }
    window.addEventListener("campus360:toast", show);
    return () => window.removeEventListener("campus360:toast", show);
  }, []);
  return (
    <div className="toaster" aria-live="polite">
      {items.map((item) => (
        <p key={item.id} className={`toast toast-${item.type}`} role={item.type === "error" ? "alert" : "status"}>
          <Icon name={item.type === "error" ? "alert" : item.type === "info" ? "spark" : "check"} size={17} />
          <span>{item.message}</span>
          <button type="button" aria-label="Fermer" onClick={() => setItems((current) => current.filter((x) => x.id !== item.id))}>
            ×
          </button>
        </p>
      ))}
    </div>
  );
}
