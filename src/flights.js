import { transportFactor } from "./development.js";
import * as T from "three";
import { part, group, batch, arrow, navy, gold, teal, snow } from "./models";
import { moving } from "./backdrop";
import { travelTime } from "./fleet";

export function flights(scene, goods) {
  const units = new Map();
  const shadow = new T.MeshBasicMaterial({
    color: 0x244558,
    transparent: true,
    opacity: 0.27,
    depthWrite: false,
  });
  // Draw chevrons in world space, so a route turns with the camera and
  // remains anchored to the equipment when zooming or panning.
  function path(a, b) {
    const route = group(),
      length = Math.hypot(b.x - a.x, b.z - a.z);
    const count = Math.max(3, Math.round(length / 0.31));
    for (let i = 1; i < count; i++) {
      const p = i / count;
      const h = 1.1 + Math.sin(p * Math.PI) * 0.53;
      if (i % 6 === 2) arrow(route, h, p * length, 0x04796e);
      else part(route, snow, p * length, h, 0, 0.105, 0.105, 0.105, "rock");
    }
    batch(route);
    route.position.set(a.x, 0, a.z);
    route.rotation.y = Math.atan2(a.z - b.z, b.x - a.x);
    route.traverse((o) => (o.castShadow = false));
    moving(route);
    scene.add(route);
    return route;
  }
  function create(kind, a, b) {
    const root = group(scene),
      body = group(root),
      payload = group(body, 0, -0.61, 0);
    payload.scale.setScalar(1.35);
    const hull = goods[kind].clone();
    body.add(hull);
    hull.scale.setScalar(kind === 19 ? 2.05 : 2.45);
    const rotors = [];
    for (const side of [-1, 1]) {
      if (kind === 19) {
        part(body, snow, 0.43 * side, 0.03, 0, 0.25, 0.22, 0.3, "soft");
        part(body, teal, 0.49 * side, 0.15, 0, 0.28, 0.1, 0.28, "round");
        part(body, gold, 0.49 * side, 0.245, 0, 0.11, 0.1, 0.11, "round");
      }
      for (const z of kind === 19 ? [0] : [-0.37, 0.37]) {
        const hub = group(body, (kind === 19 ? 0.49 : 0.37) * side, 0.24, z);
        part(hub, navy, 0, 0, 0, 0.52, 0.035, 0.072, "soft");
        for (const dx of [-0.24, 0.24])
          part(hub, gold, dx, 0, 0, 0.055, 0.04, 0.075);
        rotors.push(hub);
      }
    }
    const shade = part(root, navy, 0, 0.03, 0, 0.79, 0.01, 0.58, "round");
    shade.material = shadow;
    root.traverse((o) => (o.castShadow = false));
    moving(root);
    return { root, body, payload, route: path(a, b), rotors };
  }
  return (s, time, frac) => {
    frac *= transportFactor(s);
    const active = new Set();
    for (const [n, u] of s.fleet.entries()) {
      if (u.from === null) continue;
      active.add(u);

      const a = s.map[u.from],
        b = s.map[u.to],
        end = travelTime(u, s.map);
      if (!units.has(u)) units.set(u, create(u.kind, a, b));
      const { root, body, payload, rotors, route } = units.get(u);
      route.visible = s.showRoutes !== false;
      const loaded = u.cargo !== null;
      const step = u.position + (loaded ? frac : u.position > 0 ? -frac : 0);
      const p = Math.max(0, Math.min(1, step / end));
      const dx = b.x - a.x,
        dz = b.z - a.z;
      const lift = Math.sin(Math.PI * p);
      root.position.set(a.x + p * dx, 0, a.z + p * dz);
      body.position.y =
        2.02 +
        Math.min(1, lift * 2) * 0.68 +
        Math.sin(time * 4 + n) * 0.05 +
        (n % 3) * 0.15;
      body.rotation.y =
        Math.atan2(dx, dz) + (loaded || u.position === 0 ? 0 : Math.PI);
      body.rotation.x = 0.12 * lift;
      rotors.forEach(
        (hub, j) => (hub.rotation.y = time * 33 * (j % 2 ? -1 : 1)),
      );
      payload.visible = loaded;
      if (loaded && payload.userData.type !== u.cargo) {
        payload.clear();
        payload.add(goods[u.cargo].clone());
        payload.traverse((o) => (o.castShadow = false));
        moving(payload);
        payload.userData.type = u.cargo;
      }
    }
    for (const [u, model] of units)
      if (!active.has(u)) {
        scene.remove(model.root, model.route);
        model.route.children.forEach((mesh) => mesh.dispose());
        model.route.children[0].material.dispose();
        units.delete(u);
      }
  };
}
