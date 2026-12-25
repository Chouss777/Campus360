// Maquette schématique de la FPK d'après sa façade. L'emplacement des salles reste à confirmer.
import {
  AmbientLight, BoxGeometry, CanvasTexture, ConeGeometry, CylinderGeometry, DirectionalLight, Group, IcosahedronGeometry,
  InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, OrthographicCamera, PlaneGeometry, Scene, Sprite,
  SpriteMaterial, SRGBColorSpace, TorusGeometry, Vector3, WebGLRenderer,
} from "three";

const DEG = Math.PI / 180;
const CENTER = new Vector3(9.5, 1.5, 4.2);
// Un arrêt par étape du récit : ouverture, quatre événements, clubs. Le total fait un tour complet.
const STOPS = [
  { az: 45, zoom: 1, at: CENTER },
  { az: -22, zoom: 1.32, at: new Vector3(9.5, 2, 4.5) },
  { az: -150, zoom: 1.25, at: new Vector3(9.5, 2, 4) },
  { az: -205, zoom: 1.28, at: new Vector3(11, 2.6, 4) },
  { az: -285, zoom: 1.28, at: new Vector3(12, 2.4, 4.2) },
  { az: -315, zoom: 0.74, at: CENTER },
];
const ANCHORS = { info: new Vector3(8.6, 3.4, 4), amph: new Vector3(14, 6.95, 4.3), poly: new Vector3(18.2, 4.7, 4.3) };
const lerp = (a, b, t) => a + (b - a) * t;
const settle = (t) => t * t * (3 - 2 * t);

export function createCampus(canvas, { logos, onFrame }) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.shadowMap.enabled = true;
  const scene = new Scene();
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 140);
  scene.add(new AmbientLight(0xe9e3ff, 2.1));
  const sun = new DirectionalLight(0xffffff, 2.3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -18, right: 18, top: 18, bottom: -18, near: 1, far: 90 });
  sun.shadow.normalBias = 0.05;
  sun.target.position.copy(CENTER);
  scene.add(sun, sun.target);

  const paint = (color) => new MeshLambertMaterial({ color });
  const wall = paint(0xf4f0ff), violet = paint(0x6a4cff), roof = paint(0x7d64ff), glass = paint(0x2a1c7a), ground = paint(0xfbfaff);
  const path = paint(0xe2daff), leaf = paint(0xa897ff), trunk = paint(0x6f5fb8), white = paint(0xffffff), red = paint(0xc1272d), pole = paint(0x1e284a);
  const rooms = Object.fromEntries(Object.keys(ANCHORS).map((key) => [key, new MeshLambertMaterial({ color: 0x2a1c7a, emissive: 0xffa51f, emissiveIntensity: 0 })]));

  // x : le long de la façade ; y : vers la rue ; z : hauteur.
  function box(x0, x1, y0, y1, z0, z1, material, shadow = true) {
    const mesh = new Mesh(new BoxGeometry(x1 - x0, z1 - z0, y1 - y0), material);
    mesh.position.set((x0 + x1) / 2, (z0 + z1) / 2, (y0 + y1) / 2);
    mesh.castShadow = mesh.receiveShadow = shadow;
    scene.add(mesh);
  }
  const pane = 0.05;
  const front = (x0, x1, y, z0, z1, m) => box(x0, x1, y, y + pane, z0, z1, m, false);
  const back = (x0, x1, y, z0, z1, m) => box(x0, x1, y - pane, y, z0, z1, m, false);
  const right = (x, y0, y1, z0, z1, m) => box(x, x + pane, y0, y1, z0, z1, m, false);
  const left = (x, y0, y1, z0, z1, m) => box(x - pane, x, y0, y1, z0, z1, m, false);

  box(-2, 21, -2.5, 12, -0.5, 0, ground);
  box(10.2, 11.7, 7, 12, 0, 0.04, path, false);
  box(12.9, 14.9, 8, 12, 0, 0.04, path, false);
  // Bloc bas
  box(0, 5, 1, 7.4, 0, 2.1, violet);
  for (let i = 0; i < 6; i++) front(0.6 + i * 0.72, 0.82 + i * 0.72, 7.4, 1.35, 1.57, wall);
  box(1.6, 5, 1.4, 6, 2.1, 3.1, wall);
  front(2, 3.3, 6, 2.35, 2.9, glass); front(3.45, 4.75, 6, 2.35, 2.9, glass); left(1.6, 2.2, 5.2, 2.35, 2.9, glass);
  // Hall : salle informatique
  box(5, 12, 1, 7, 0, 3.1, wall);
  for (let i = 0; i < 3; i++) front(5.5 + i * 0.42, 5.64 + i * 0.42, 7, 0.8, 2.3, violet);
  front(7.1, 8.4, 7, 1.1, 2.3, rooms.info); front(8.55, 9.85, 7, 1.1, 2.3, rooms.info);
  for (let i = 0; i < 4; i++) back(5.6 + i * 1.5, 6.8 + i * 1.5, 1, 1, 2.4, rooms.info);
  front(10.2, 11.7, 7, 0, 2.8, glass); box(10.15, 11.75, 7, 7.09, 1.32, 1.42, violet, false); box(10.9, 11, 7, 7.09, 0, 1.32, violet, false);
  box(1.2, 12.3, 0.7, 7.6, 3.1, 3.4, roof);
  for (const [x, y] of [[4, 3], [7, 2.4], [9.5, 4.6]]) box(x, x + 0.9, y, y + 0.7, 3.4, 3.85, wall);
  // Tour : amphithéâtre
  box(12, 16, 0.6, 8, 0, 6.6, wall);
  box(12.7, 15.3, 8, 8.12, 0, 4.1, violet, false);
  for (let i = 0; i < 3; i++) front(13.2 + i * 0.65, 13.5 + i * 0.65, 8.12, 1.7, 3.4, glass);
  for (const [x0, x1] of [[12.7, 13.95], [14.05, 15.3]]) for (const [z0, z1] of [[4.45, 5.15], [5.25, 5.95]]) {
    front(x0, x1, 8, z0, z1, rooms.amph); back(x0, x1, 0.6, z0, z1, rooms.amph);
  }
  for (const y of [1.3, 3.1, 4.9, 6.4]) { right(16, y, y + 1.2, 5.05, 5.95, rooms.amph); left(12, y, y + 1.2, 4.6, 5.95, rooms.amph); }
  for (let i = 0; i < 3; i++) back(12.8 + i * 0.95, 13.4 + i * 0.95, 0.6, 1.1, 3.4, glass);
  box(11.7, 16.3, 0.3, 8.4, 6.6, 6.95, roof);
  // Aile : espace polyvalent
  box(16, 20, 1.2, 7.4, 0, 4.7, wall);
  for (const x of [16.7, 18.2]) { front(x, x + 1, 7.4, 0.9, 2, rooms.poly); front(x, x + 1, 7.4, 3, 4.1, glass); back(x, x + 1, 1.2, 0.9, 2, rooms.poly); back(x, x + 1, 1.2, 3, 4.1, glass); }
  for (const y of [2, 3.8, 5.6]) { right(20, y, y + 1.1, 0.9, 2, rooms.poly); right(20, y, y + 1.1, 3, 4.1, glass); }
  box(15.95, 20.15, 1.05, 7.55, 4.7, 4.85, white);

  const add = (geometry, material, x, y, z) => { const mesh = new Mesh(geometry, material); mesh.position.set(x, z, y); mesh.castShadow = true; scene.add(mesh); return mesh; };
  add(new CylinderGeometry(0.05, 0.05, 2.6), pole, 12.6, 1.5, 8.2);
  const flag = add(new PlaneGeometry(1.2, 0.75), red, 13.22, 1.5, 9.1); flag.material.side = 2;
  // Clôture blanche de la façade, avec le passage devant l'entrée
  const posts = [];
  for (let x = -1.8; x <= 20.9; x += 0.42) if (x < 9.9 || x > 15.2) posts.push([x, 11.6]);
  const fence = new InstancedMesh(new BoxGeometry(0.12, 0.75, 0.08), white, posts.length);
  posts.forEach(([x, y], i) => fence.setMatrixAt(i, new Matrix4().makeTranslation(x, 0.37, y)));
  fence.castShadow = true; scene.add(fence);
  const crown = new IcosahedronGeometry(0.62, 1), cone = new ConeGeometry(0.55, 1.9, 7), stem = new CylinderGeometry(0.07, 0.09, 0.7);
  for (const [x, y, s] of [[-0.8, 9.6, 1], [2.6, 10.4, 1.15], [5.8, 9.4, 0.9], [8.4, 10.3, 1], [17.4, 10, 1.1], [19.8, 9.2, 0.95], [-1.1, 3.2, 1.05]]) {
    add(stem, trunk, x, y, 0.35); add(crown, leaf, x, y, 0.55 + 0.62 * s).scale.setScalar(s);
  }
  for (const [x, y] of [[1, -1.3], [3.6, -1.6], [7.8, -1.4], [11, -1.7], [17, -1.2], [19.6, -1.5]]) { add(stem, trunk, x, y, 0.2); add(cone, leaf, x, y, 1.4); }

  // Les clubs en orbite, visibles à la dernière étape
  const orbit = new Group(); orbit.position.copy(CENTER).setY(3.4); scene.add(orbit);
  const ringMaterial = new MeshBasicMaterial({ color: 0x6a4cff, transparent: true, opacity: 0 });
  const ring = new Mesh(new TorusGeometry(15.2, 0.05, 8, 160), ringMaterial); ring.rotation.x = 90 * DEG; orbit.add(ring);
  const sprites = logos.map((url, i) => {
    const material = new SpriteMaterial({ transparent: true, opacity: 0 });
    const sprite = new Sprite(material); sprite.scale.setScalar(3.5);
    const angle = (i / logos.length) * Math.PI * 2; sprite.position.set(Math.cos(angle) * 15.2, 0, Math.sin(angle) * 15.2);
    orbit.add(sprite);
    const image = new Image();
    image.onload = () => {
      if (dead) return;
      const c = document.createElement("canvas"); c.width = c.height = 256; const g = c.getContext("2d");
      g.beginPath(); g.arc(128, 128, 122, 0, 7); g.fillStyle = "#fff"; g.fill(); g.lineWidth = 8; g.strokeStyle = "#6a4cff"; g.stroke();
      g.beginPath(); g.arc(128, 128, 114, 0, 7); g.clip();
      const k = 190 / Math.max(image.width, image.height); g.drawImage(image, 128 - image.width * k / 2, 128 - image.height * k / 2, image.width * k, image.height * k);
      material.map = new CanvasTexture(c); material.map.colorSpace = SRGBColorSpace; material.needsUpdate = true; wake();
    };
    image.src = url;
    return material;
  });

  let dead = false, frame = 0, target = 0, progress = 0, drag = 0, dragTarget = 0, hour = 15, hourTarget = 15, last = 0, size = [1, 1];
  const glow = { info: 0, amph: 0, poly: 0 }, glowTarget = { ...glow }, point = new Vector3();

  function draw(now) {
    frame = 0;
    const k = 1 - Math.exp(-Math.min(now - last, 60) / 110); last = now;
    let moving = false;
    const ease = (value, goal) => { if (Math.abs(goal - value) < 0.002) return goal; moving = true; return lerp(value, goal, k); };
    progress = ease(progress, target); drag = ease(drag, dragTarget); hour = ease(hour, hourTarget);
    for (const key in glow) { glow[key] = ease(glow[key], glowTarget[key]); rooms[key].emissiveIntensity = glow[key]; rooms[key].color.setHex(0x2a1c7a).multiplyScalar(1 - glow[key]); }

    const i = Math.min(Math.floor(progress), STOPS.length - 2), t = settle(progress - i), a = STOPS[i], b = STOPS[i + 1];
    const az = (lerp(a.az, b.az, t) + drag) * DEG, zoom = lerp(a.zoom, b.zoom, t), look = point.lerpVectors(a.at, b.at, t).clone();
    camera.position.set(look.x + Math.sin(az) * 43, look.y + 25, look.z + Math.cos(az) * 43);
    camera.lookAt(look);
    const [w, h] = size, half = Math.max(10.6, 13.6 / (w / h)) / zoom;
    Object.assign(camera, { top: half, bottom: -half, right: half * w / h, left: -half * w / h }); camera.updateProjectionMatrix();
    // Matin à gauche, après-midi à droite : les ombres suivent l'heure de l'événement.
    const light = az + (hour - 12) * 13 * DEG;
    sun.position.set(CENTER.x + Math.sin(light) * 30, 34 - Math.abs(hour - 12) * 2.4, CENTER.z + Math.cos(light) * 30);
    const show = Math.max(0, Math.min(1, (progress - 4.3) / 0.6));
    ringMaterial.opacity = show * 0.5; orbit.visible = show > 0; orbit.rotation.y = -(progress - 5) * 1.2; for (const m of sprites) m.opacity = show;
    renderer.render(scene, camera);
    onFrame(Object.fromEntries(Object.entries(ANCHORS).map(([key, v]) => { const p = v.clone().project(camera); return [key, [(p.x + 1) / 2 * w, (1 - p.y) / 2 * h]]; })));
    if (moving) wake();
  }
  function wake() { if (!frame && !dead && !paused) frame = requestAnimationFrame(draw); }
  let paused = false;

  return {
    setProgress(value) { target = Math.max(0, Math.min(STOPS.length - 1, value)); wake(); },
    setRooms(keys) { for (const key in glowTarget) glowTarget[key] = keys.includes(key) ? 1 : 0; wake(); },
    setHour(value) { hourTarget = value; wake(); },
    setDrag(value) { dragTarget = value; wake(); },
    setPaused(value) { paused = value; wake(); },
    resize(w, h) { size = [w, h]; renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(w, h, false); wake(); },
    dispose() { dead = true; cancelAnimationFrame(frame); scene.traverse((o) => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose?.(); }); renderer.dispose(); },
  };
}
