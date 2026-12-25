import { useEffect, useRef } from "react";
import { TODAY, dayKey, dayNumber, longDate, shortMonth, shortWeekday } from "./data.js";

/** Frise de jours : un trait par jour vide, une case par jour avec événement. */
export function DayRuler({ events, days = 36, selected, onSelect, booking }) {
  const scroller = useRef(null);
  const byDay = Map.groupBy(events, (event) => dayKey(event.date));
  const list = Array.from({ length: days }, (_, i) => new Date(TODAY.getFullYear(), TODAY.getMonth(), TODAY.getDate() + i));
  useEffect(() => {
    const el = scroller.current, on = el.querySelector("[aria-pressed=true]");
    if (on) el.scrollTo({ left: on.offsetLeft - el.clientWidth / 2 + 36 });
  }, [selected]);
  return (
    <div className="ruler" ref={scroller}>
      <ol>
        {list.map((day, i) => {
          const items = byDay.get(dayKey(day));
          if (!items) return <li key={i} className={`tick ${day.getDay() === 1 ? "monday" : ""}`} aria-hidden="true">{i === 0 && <span>Auj.</span>}</li>;
          const mine = items.some((event) => booking?.has(event));
          return (
            <li key={i}>
              <button type="button" className="day" data-mine={mine || undefined} aria-pressed={selected === dayKey(day)} onClick={() => onSelect(items[0], dayKey(day))}
                aria-label={`${longDate(day)}, ${items.length} événement${items.length > 1 ? "s" : ""}${mine ? ", place réservée" : ""}`}>
                <span>{shortWeekday(day)}</span><strong>{dayNumber(day)}</strong><span>{shortMonth(day)}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
