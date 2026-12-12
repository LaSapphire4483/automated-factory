import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

const geometries = new Map(),
  paints = new Map();
export const navy = 0x344860,
  snow = 0xfffdf0,
  orange = 0xff812c,
  gold = 0xffc537,
  teal = 0x16b8a2;
function shape(type) {
  if (!geometries.has(type)) {
    const g =
      type === "soft"
        ? new RoundedBoxGeometry(1, 1, 1, 1, 0.12)
        : type === "rock"
          ? new T.DodecahedronGeometry(0.55)
          : type === "gem"
            ? new T.IcosahedronGeometry(0.62)
            : type === "cone"
              ? new T.CylinderGeometry(0.03, 0.5, 1, 9)
              : type === "taper"
                ? new T.CylinderGeometry(0.34, 0.5, 1, 12)
                : type === "round"
                  ? new T.CylinderGeometry(0.5, 0.5, 1, 16)
                  : new T.BoxGeometry();
    geometries.set(type, g);
  }
  return geometries.get(type);
}
export function group(parent, x = 0, y = 0, z = 0) {
  const g = new T.Group();
  parent?.add(g);
  g.position.set(x, y, z);
  return g;
}
export function part(parent, color, x, y, z, w, h, d, type = "box") {
  if (!paints.has(color))
    paints.set(color, new T.MeshLambertMaterial({ color, flatShading: true }));
  const obj = new T.Mesh(shape(type), paints.get(color));
  obj.position.set(x, y, z);
  obj.scale.set(w, h, d);
  obj.receiveShadow = obj.castShadow = true;
  parent.add(obj);
  return obj;
}
// Share one draw call per geometry for the island, including vegetation that can be cleared.
export function batch(root) {
  const buckets = new Map(),
    tiles = new Map();
  root.updateMatrixWorld();
  root.traverse((obj) => {
    if (!obj.isMesh) return;
    if (!buckets.has(obj.geometry)) buckets.set(obj.geometry, []);
    buckets.get(obj.geometry).push(obj);
  });
  root.clear();
  const mat = new T.MeshLambertMaterial({ flatShading: true });
  for (const [geometry, objects] of buckets) {
    const mesh = new T.InstancedMesh(geometry, mat, objects.length);
    mesh.castShadow = mesh.receiveShadow = true;
    objects.forEach((obj, i) => {
      mesh.setMatrixAt(i, obj.matrixWorld);
      mesh.setColorAt(i, obj.material.color);
      let id = obj.parent?.userData.tile;
      if (id) {
        if (!tiles.has(id)) tiles.set(id, []);
        tiles.get(id).push([mesh, i, obj.matrixWorld]);
      }
    });
    root.add(mesh);
  }
  const hidden = new T.Matrix4().makeScale(0, 0, 0);
  return (id, visible) => {
    for (const [mesh, i, matrix] of tiles.get(id) || []) {
      mesh.setMatrixAt(i, visible ? matrix : hidden);
      mesh.instanceMatrix.needsUpdate = true;
    }
  };
}
export function arrow(g, y = 0.2, x = 0.32, c = snow) {
  for (let i of [-1, 1])
    part(g, c, x, y, i * 0.065, 0.19, 0.028, 0.06).rotation.y = i * 0.73;
}
export function machine(k) {
  const g = group(),
    rotor = group(g);
  const box = (...args) => part(g, ...args);
  const color = [gold, navy, 0xf36137, teal, 0x478afa, 0x9564de, 0xf6a12a][k];
  if (k === 1 || k === 6) {
    box(navy, 0, 0.125, 0, 1, 0.15, 0.72, "soft");
    for (let i of [-1, 1]) {
      const rail = box(
        k === 6 ? gold : 0xc3d7df,
        0,
        0.2,
        0.34 * i,
        0.99,
        0.12,
        0.075,
        "soft",
      );
      rail.name = "rail" + i;
      const link = group(g, 0, 0, i * 0.398);
      link.name = "link" + i;
      part(link, navy, 0, 0.124, 0, 0.71, 0.15, 0.204);
      part(link, 0x64758a, 0, 0.201, 0, 0.59, 0.03, 0.17);
      for (const x of [-0.34, 0.34])
        part(link, k === 6 ? gold : 0xc3d7df, x, 0.2, 0, 0.075, 0.12, 0.2);
      link.visible = k === 6;
      rail.visible = !link.visible;
      for (let j of [-1, 1])
        box(orange, j * 0.34, 0.08, i * 0.3, 0.14, 0.15, 0.11);
    }
    for (let i = -2; i <= 2; i++)
      box(0x64758a, 0.2 * i, 0.2, 0, 0.17, 0.03, 0.59);
    arrow(g, 0.225, 0.18, gold);
    if (k === 6)
      for (let i of [-1, 1]) {
        let a = group(g);
        a.rotation.y = (i * Math.PI) / 2;
        arrow(a, 0.24, 0.18);
      }
  } else {
    box(navy, 0, 0.092, 0, 0.96, 0.18, 0.92, "soft");
    box(color, 0, 0.21, 0, 0.89, 0.16, 0.85, "soft");
    box(snow, -0.05, 0.39, 0, 0.74, 0.32, 0.77, "soft");
    for (let i of [-1, 1]) {
      box(navy, -0.07, 0.39, i * 0.39, 0.43, 0.16, 0.025);
      box(0x79dfed, -0.11, 0.41, i * 0.405, 0.28, 0.069, 0.022);
      box(color, -0.34, 0.4, i * 0.385, 0.09, 0.31, 0.05);
    }
    box(navy, 0.345, 0.315, 0, 0.12, 0.28, 0.46, "soft");
    box(0x203049, 0.41, 0.29, 0, 0.02, 0.19, 0.35);
    if (k === 0) {
      for (let i of [-1, 1]) {
        box(gold, -0.19, 0.79, i * 0.31, 0.15, 0.57, 0.105, "soft");
        box(navy, -0.18, 0.87, i * 0.31, 0.17, 0.1, 0.12);
      }
      box(orange, -0.1, 1.065, 0, 0.55, 0.13, 0.82, "soft");
      box(gold, -0.1, 1.14, 0, 0.44, 0.08, 0.72, "soft");
      part(rotor, navy, 0, 0.8, 0, 0.13, 0.55, 0.13, "round");
      for (let i = 0; i < 4; i++)
        part(
          rotor,
          i % 2 ? gold : navy,
          0,
          0.57 + i * 0.09,
          0,
          0.39,
          0.075,
          0.39,
          "taper",
        );
      box(navy, -0.29, 1.24, 0, 0.18, 0.14, 0.18, "round");
    } else if (k === 2) {
      box(color, 0, 0.61, 0, 0.81, 0.25, 0.83, "soft");
      for (let z of [-0.18, 0.18]) {
        box(navy, -0.18, 0.92, z, 0.29, 0.6, 0.29, "taper");
        box(snow, -0.18, 1.06, z, 0.25, 0.09, 0.25, "round");
        box(color, -0.18, 1.22, z, 0.29, 0.1, 0.29, "round");
        box(navy, -0.18, 1.278, z, 0.19, 0.024, 0.19, "round");
      }
      for (let z of [-0.15, 0, 0.15])
        box(gold, 0.412, 0.61, z, 0.03, 0.13, 0.08);
    } else if (k === 3) {
      box(teal, 0, 0.63, 0, 0.93, 0.18, 0.92, "soft");
      for (let i of [-1, 1]) box(0x218a86, i * 0.2, 0.76, 0, 0.05, 0.12, 0.54);
      box(teal, 0, 0.85, 0, 0.72, 0.16, 0.44, "soft");
      box(snow, 0, 0.94, 0, 0.1, 0.02, 0.38);
      arrow(g, 0.96, 0.13);
      box(navy, -0.33, 0.95, -0.3, 0.04, 0.62, 0.04);
      box(orange, -0.185, 1.18, -0.3, 0.3, 0.19, 0.035);
    } else {
      box(color, 0, 0.6, 0, 0.87, 0.16, 0.83, "soft");
      for (let i of [-1, 1]) box(navy, -0.24, 0.83, i * 0.3, 0.14, 0.5, 0.11);
      box(color, -0.08, 1.11, 0, 0.66, 0.18, 0.8, "soft");
      part(rotor, snow, 0, 0.92, 0, 0.28, 0.24, 0.28, "round");
      part(rotor, gold, 0, 0.81, 0, 0.47, 0.095, 0.48, "soft");
      box(navy, -0.08, 1.24, 0, 0.42, 0.1, 0.42, "round");
    }
    if (k !== 3) arrow(g, 0.57, 0.37, navy);
  }
  return { g, rotor };
}
export function cargo(i) {
  const g = group();
  if (i === 7) {
    for (let j = -1; j <= 1; j++)
      part(
        g,
        j === 0 ? 0x6fefff : 0x26bbd8,
        j * 0.094,
        0,
        0,
        0.16,
        j === 0 ? 0.43 : 0.29,
        0.2,
        "gem",
      ).rotation.z = -j * 0.4;
    return g;
  }
  if (i === 8) {
    for (let y of [-0.045, 0.045])
      part(g, 0x7ddfee, 0, y, 0, 0.34, 0.07, 0.28, "soft");
    part(g, snow, -0.07, 0.086, 0, 0.025, 0.012, 0.22).rotation.y = 0.4;
    return g;
  }
  if (i === 9) {
    part(g, navy, 0, 0, 0, 0.35, 0.15, 0.35, "round");
    part(g, 0x24ccff, 0, 0.074, 0, 0.28, 0.13, 0.28, "rock");
    part(g, snow, -0.055, 0.14, 0.04, 0.07, 0.03, 0.07, "round");
    return g;
  }
  if (i === 10) {
    part(g, gold, 0, 0, 0, 0.35, 0.26, 0.2, "soft");
    part(g, navy, 0, 0, 0.11, 0.21, 0.12, 0.21, "round").rotation.x =
      Math.PI / 2;
    part(g, 0x65e2ff, 0, 0, 0.18, 0.14, 0.03, 0.14, "round").rotation.x =
      Math.PI / 2;
    part(g, navy, -0.08, 0.14, 0, 0.1, 0.05, 0.09);
    return g;
  }
  if (i === 11) {
    part(g, snow, 0, 0, 0, 0.22, 0.16, 0.28, "soft");
    part(g, 0x2185d4, 0, 0.01, 0.135, 0.16, 0.105, 0.05, "soft");
    for (let j of [-1, 1]) {
      part(g, orange, 0, 0.04, 0, 0.041, 0.055, 0.43).rotation.y = j * 0.785;
      for (let k of [-1, 1])
        part(g, navy, 0.15 * j, 0.086, 0.15 * k, 0.15, 0.04, 0.15, "round");
    }
    return g;
  }
  const color = [
    0x637b9b,
    orange,
    0xd5e7f6,
    0xff9966,
    gold,
    0xf66c28,
    0x856aff,
  ][i];
  if (i < 2) part(g, color, 0, 0, 0, 0.34, 0.32, 0.33, "rock");
  else if (i < 4) part(g, color, 0, 0, 0, 0.32, 0.17, 0.26, "soft");
  else {
    part(g, color, 0, 0, 0, 0.33, 0.22, 0.33, "round");
    part(g, navy, 0, 0.12, 0, 0.15, 0.05, 0.15, "round");
    if (i === 4)
      for (let a = 0; a < 3; a++)
        part(g, color, 0, 0, 0, 0.39, 0.16, 0.09).rotation.y =
          (a * Math.PI) / 3;
    if (i === 5) part(g, navy, 0, 0, 0, 0.34, 0.04, 0.34, "round");
  }
  return g;
}
