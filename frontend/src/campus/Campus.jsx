import { useEffect, useRef, useState } from "react";
import drawing from "./campus.svg?raw";
import { ROOMS } from "./events.js";
import { useStill } from "./motion.js";

const SPOTS = { info: ["50.6%", "41.7%"], amph: ["65.6%", "38.1%"], poly: ["76.4%", "56.3%"] };

function RoomLabels({ labels, place, refs }) {
  return labels.map(({ room, detail, onClick, pressed }) => (
    <button key={room} type="button" className="room" data-room={room} style={place(room)} ref={refs && ((el) => { refs.current[room] = el; })} onClick={onClick} aria-pressed={pressed}>
      <strong>{ROOMS[room]}</strong><span>{detail}</span>
    </button>
  ));
}

/** Version dessinée : repli sans WebGL, animations réduites, et plan du catalogue. */
export function CampusDrawing({ rooms, labels }) {
  return (
    <div className="drawing" data-rooms={rooms.join(" ")}>
      <div dangerouslySetInnerHTML={{ __html: drawing }} />
      <RoomLabels labels={labels} place={(room) => ({ left: SPOTS[room][0], top: SPOTS[room][1] })} />
    </div>
  );
}

/** Maquette 3D chargée après le texte ; le dessin reste affiché en attendant ou en cas d'échec. */
export function CampusStage({ api, logos, rooms, hour, labels, onReady }) {
  const still = useStill();
  const canvas = useRef(null), stage = useRef(null), refs = useRef({});
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (still || logos === null) return;
    let scene, stopped = false, observers = [];
    import("./campus-scene.js").then(({ createCampus }) => {
      if (stopped) return;
      scene = createCampus(canvas.current, {
        logos: logos.split("|").filter(Boolean),
        onFrame: (points) => { for (const key in points) if (refs.current[key]) refs.current[key].style.transform = `translate(${points[key][0]}px, ${points[key][1]}px)`; },
      });
      const measure = new ResizeObserver(([entry]) => scene.resize(entry.contentRect.width, entry.contentRect.height));
      const watch = new IntersectionObserver(([entry]) => scene.setPaused(!entry.isIntersecting));
      measure.observe(stage.current); watch.observe(stage.current); observers = [measure, watch];
      api.current = scene;
      setReady(true);
    }).catch(() => {}); // WebGL absent ou chargement échoué : le dessin reste en place.
    return () => { stopped = true; observers.forEach((o) => o.disconnect()); scene?.dispose(); api.current = null; setReady(false); };
  }, [still, api, logos]);

  const key = rooms.join();
  useEffect(() => {
    if (!ready) return;
    api.current.setRooms(key.split(",")); api.current.setHour(hour); onReady();
  }, [ready, key, hour, api, onReady]);

  const drag = useRef(null);
  const release = () => { if (drag.current !== null) { drag.current = null; api.current?.setDrag(0); } };
  return (
    <div className="stage" ref={stage} data-ready={ready || undefined}>
      <canvas ref={canvas} role="img" aria-label="Maquette de la Faculté Polydisciplinaire de Khouribga. Les salles éclairées accueillent un événement."
        onPointerDown={(e) => { drag.current = e.clientX; e.currentTarget.setPointerCapture(e.pointerId); }}
        onPointerMove={(e) => { if (drag.current !== null) api.current?.setDrag((drag.current - e.clientX) * 0.35); }}
        onPointerUp={release} onPointerCancel={release} />
      {ready ? <div className="room-layer"><RoomLabels labels={labels} refs={refs} place={() => undefined} /></div> : <CampusDrawing rooms={rooms} labels={labels} />}
    </div>
  );
}
