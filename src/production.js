import * as T from "three";
import { dirs, key, recipe } from "./game.js";
import { transportFactor } from "./development.js";
import { footprintShadow } from "./finish.js";
import { group, part, machine } from "./models.js";

// Store only per-instance transforms, not a copy of every Three.js node per
// belt, rotor and product. Buffers grow geometrically and are reused.
export function instances(scene, layer) {
  const buckets = new Map(),
    ids = new WeakMap();
  function add(source, matrix) {
    let id = ids.get(source);
    if (id === undefined) {
      id = source.geometry.id + "/" + source.material.id;
      ids.set(source, id);
    }
    let mesh = buckets.get(id);
    if (!mesh || mesh.count === mesh.instanceMatrix.count) {
      const old = mesh;
      mesh = new T.InstancedMesh(
        source.geometry,
        source.material,
        old ? old.count * 2 : 8,
      );
      mesh.count = 0;
      mesh.layers.set(layer);
      mesh.frustumCulled = false; // the caller already rejects off-screen cells
      mesh.castShadow = layer === 2;
      mesh.receiveShadow = source.receiveShadow;
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      if (old) {
        mesh.instanceMatrix.array.set(old.instanceMatrix.array);
        mesh.count = old.count;
        scene.remove(old);
        old.dispose();
      }
      buckets.set(id, mesh);
      scene.add(mesh);
    }
    mesh.setMatrixAt(mesh.count++, matrix);
  }
  function begin() {
    for (const mesh of buckets.values()) mesh.count = 0;
  }
  function finish() {
    for (const mesh of buckets.values()) {
      mesh.visible = mesh.count > 0;
      if (!mesh.visible) continue;
      const buffer = mesh.instanceMatrix;
      buffer.clearUpdateRanges();
      buffer.addUpdateRange(0, mesh.count * 16);
      buffer.needsUpdate = true;
    }
  }
  function clear() {
    for (const mesh of buckets.values()) {
      scene.remove(mesh);
      mesh.dispose();
    }
    buckets.clear();
  }
  return { begin, add, finish, clear };
}
function parts(root) {
  const result = [];
  root.updateMatrixWorld(true);
  root.traverseVisible((o) => {
    if (o.isMesh) result.push(o);
  });
  return result;
}
function prototype(g, k) {
  const rotor = g.getObjectByName("rotor");
  const head = parts(rotor);
  rotor.visible = false;
  g.add(footprintShadow(k));
  // Each side opens independently on curves. All variants share geometry.
  const variants = [];
  for (let mask = 0; mask < (k === 1 ? 4 : 1); mask++) {
    if (k === 1)
      for (const side of [-1, 1]) {
        const open = !!(mask & (side < 0 ? 1 : 2));
        g.getObjectByName("link" + side).visible = open;
        g.getObjectByName("rail" + side).visible = !open;
      }
    variants.push(parts(g));
  }
  return { head, variants };
}
function connections(m, map) {
  if (m.k !== 1) return 0;
  let mask = 0;
  for (const side of [-1, 1]) {
    const d = (m.d + side + 4) % 4;
    const [dx, dz] = dirs[d];
    const a = map[key(m.x + dx, m.z + dz)];
    if (a && a.k !== 3 && (a.k === 6 ? a.d !== d : a.d === (d + 2) % 4))
      mask |= side < 0 ? 1 : 2;
  }
  return mask;
}

export function production(scene, machines, goods, vapour) {
  const fixed = instances(scene, 0),
    motion = instances(scene, 1),
    shadows = instances(scene, 2);
  const detail = machines.map(prototype);
  const compact = machines.map((_, i) => prototype(machine(i, true).g, i));
  const cargo = goods.map(parts);
  const icons = cargo.map((list) => {
    const root = group();
    part(
      root,
      list[0].material.color.getHex(),
      0,
      0,
      0,
      0.32,
      0.28,
      0.32,
      "gem",
    );
    return parts(root);
  });
  const cast = part(group(), 0xffffff, 0, 0, 0, 1, 1, 1);
  // Bound sprite work even in a screen filled with operating furnaces.
  const steam = group(scene),
    puffLimit = 240;
  const world = new T.Matrix4(),
    local = new T.Matrix4(),
    combined = new T.Matrix4();
  const projection = new T.Matrix4(),
    point = new T.Vector3();
  const active = [];
  let cells = [],
    small = false;
  function emit(batch, objects) {
    for (const o of objects)
      batch.add(o, combined.multiplyMatrices(world, o.matrixWorld));
  }
  function sync(map) {
    cells = Object.values(map);
    if (!cells.length) {
      fixed.clear();
      motion.clear();
      shadows.clear();
      active.length = 0;
      steam.clear();
      return;
    }
    shadows.begin();
    for (const m of cells) {
      // Coarse shadow casters stay in the world while the camera moves.
      const belt = m.k === 1 || m.k === 6;
      const h = belt ? 0.23 : m.k === 3 ? 0.86 : 1.14;
      world.makeScale(
        belt && m.d % 2 ? 0.74 : 0.89,
        h,
        belt && !(m.d % 2) ? 0.74 : 0.89,
      );
      world.setPosition(m.x, h / 2, m.z);
      shadows.add(cast, world);
    }
    shadows.finish();
  }
  function project(cam, map, pixels) {
    small = pixels < 25;
    active.length = 0;
    projection.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    const marginX = 2 / (cam.right - cam.left),
      marginY = 4.6 / (cam.top - cam.bottom);
    fixed.begin();
    for (const m of cells) {
      point.set(m.x, 0, m.z).applyMatrix4(projection);
      if (Math.abs(point.x) > 1 + marginX || Math.abs(point.y) > 1 + marginY)
        continue;
      active.push(m);
      const model = (small ? compact : detail)[m.k];
      world.makeRotationY((-m.d * Math.PI) / 2).setPosition(m.x, 0, m.z);
      emit(fixed, model.variants[connections(m, map)]);
    }
    fixed.finish();
  }
  function animate(s, time, frac) {
    motion.begin();
    let puffs = 0;
    const delta = (frac * transportFactor(s) * (s.level === 3 ? 1.5 : 1)) / 8;
    for (const m of active) {
      const k = m.k;
      if (
        k === 2 &&
        !small &&
        puffs < puffLimit &&
        m.out === null &&
        recipe(m)
      ) {
        const [dx, dz] = dirs[m.d];
        for (let i = 0; i < 6; i++) {
          if (puffs === steam.children.length) {
            const sprite = new T.Sprite(vapour);
            sprite.layers.set(1);
            steam.add(sprite);
          }
          const p = steam.children[puffs++],
            f = (time * 0.73 + i / 6) % 1;
          const u = 0.37 * f * f - 0.18,
            v = (i % 2 ? 0.18 : -0.18) + 0.058 * Math.sin(7 * f + i);
          p.visible = true;
          p.position.set(
            m.x + dx * u - dz * v,
            1.33 + 0.86 * f,
            m.z + dz * u + dx * v,
          );
          p.scale.setScalar((0.28 + 0.36 * f) * Math.sin(Math.PI * f));
        }
      }
      const head = (small ? compact : detail)[k].head;
      if (head.length) {
        const working = m.out === null && (k === 0 || recipe(m));
        world.makeRotationY((-m.d * Math.PI) / 2).setPosition(m.x, 0, m.z);
        if (working && (k === 0 || k === 7))
          world.multiply(local.makeRotationY(time * 4));
        if (working && (k === 4 || k === 5))
          world.elements[13] = -0.13 * (1 - Math.cos(m.p * 6.28));
        emit(motion, head);
      }
      if (m.out === null) continue;
      const belt = k === 1 || k === 6;
      const t = belt ? Math.min(1, m.p + delta) - 0.5 : 0.46;
      const [a, b] = dirs[(t < 0 ? m.from : null) ?? m.d];
      world
        .makeRotationY(time)
        .setPosition(m.x + t * a, belt ? 0.4 : 0.34, m.z + t * b);
      emit(motion, (small ? icons : cargo)[m.out]);
    }
    for (let i = puffs; i < steam.children.length; i++)
      steam.children[i].visible = false;
    motion.finish();
  }
  return { sync, project, animate };
}
