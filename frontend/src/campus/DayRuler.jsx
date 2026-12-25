import { useEffect, useRef } from "react";
import { dayKey, dayNumber, longDate, shortMonth, shortWeekday, start, today } from "./events.js";

/** Frise de jours : un trait par jour vide, une case par jour avec événement. */
export function DayRuler({ events, days = 36, selected, onSelect, isMine }) {
  const scroller = useRef(null);
  const byDay = {};
  for (const event of events) (byDay[dayKey(start(event))] ??= []).push(event);
  const now = today();
  const list = Array.from({ length: days }, (_, i) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + i));
  useEffect(() => {
    const el = scroller.current, on = el.querySelector("[aria-pressed=true]");
    if (on) el.scrollTo({ left: on.offsetLeft - el.clientWidth / 2 + 36 });
  }, [selected]);
  return (
    <div className="ruler" ref={scroller}>
      <ol>
        {list.map((day, i) => {
          const key = dayKey(day), items = byDay[key];
          if (!items) return <li key={key} className={`tick ${day.getDay() === 1 ? "monday" : ""}`} aria-hidden="true">{i === 0 && <span>Auj.</span>}</li>;
          const mine = isMine && items.some(isMine);
          return (
            <li key={key}>
              <button type="button" className="day" data-mine={mine || undefined} aria-pressed={selected === key} onClick={() => onSelect(items[0], key)}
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
