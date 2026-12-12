import {
  mergeGeometries,
  mergeVertices,
} from "three/addons/utils/BufferGeometryUtils.js";
import { steel, alloy, glass, rubber, signal, hot, finish } from "./finish.js";
import { crown, outcrop, naturalFinish } from "./nature.js";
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
  if (!geometries.has(type) && type === "shrub")
    geometries.set(type, crown(false, true));
  if (!geometries.has(type) && type === "fastener")
    geometries.set(type, new T.CylinderGeometry(0.5, 0.5, 1, 10));
  if (!geometries.has(type) && type === "trim")
    geometries.set(type, new RoundedBoxGeometry(1, 1, 1, 1, 0.115));
  if (!geometries.has(type) && ["pine", "crown"].includes(type))
    geometries.set(type, crown(type === "pine"));
  if (!geometries.has(type) && ["stone", "quartz"].includes(type))
    geometries.set(type, outcrop(type === "quartz"));
  if (type === "sphere" && !geometries.has(type))
    geometries.set(type, new T.SphereGeometry(0.5, 16, 10));
  if (type === "ring" && !geometries.has(type))
    geometries.set(type, new T.TorusGeometry(0.405, 0.091, 10, 24));
  if (!geometries.has(type)) {
    const g =
      type === "soft"
        ? new RoundedBoxGeometry(1, 1, 1, 2, 0.115)
        : type === "rock"
          ? new T.DodecahedronGeometry(0.55)
          : type === "gem"
            ? new T.IcosahedronGeometry(0.62)
            : type === "cone"
              ? new T.CylinderGeometry(0.03, 0.5, 1, 9)
              : type === "taper"
                ? new T.CylinderGeometry(0.34, 0.5, 1, 24)
                : type === "round"
                  ? new T.CylinderGeometry(0.5, 0.5, 1, 24)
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
  if (!paints.has(color)) paints.set(color, finish(color));
  if (type === "round" && w <= 0.12) type = "fastener";
  if (type === "soft" && Math.min(w, h, d) < 0.09) type = "trim";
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
    finishes = new Map(),
    tiles = new Map();
  root.updateMatrixWorld();
  root.traverse((obj) => {
    if (!obj.isMesh) return;
    const point = obj.matrixWorld.elements;
    const cell = obj.geometry.userData.surface
      ? Math.floor(point[12] / 8) + "," + Math.floor(point[14] / 8)
      : "";
    const id = obj.geometry.id + ":" + cell;
    if (!buckets.has(id)) buckets.set(id, []);
    buckets.get(id).push(obj);
  });
  root.clear();
  const mat = new T.MeshLambertMaterial();
  for (const objects of buckets.values()) {
    const geometry = objects[0].geometry;
    const kind = geometry.userData.surface;
    if (kind && !finishes.has(kind)) finishes.set(kind, naturalFinish(kind));
    const mesh = new T.InstancedMesh(
      geometry,
      finishes.get(kind) ?? mat,
      objects.length,
    );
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
    mesh.computeBoundingSphere();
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
// Recessed fasteners, cooling slots and distinct working heads keep machines
// recognizable even when the camera is close to the production line.
function fittings(g, k, rotor, color) {
  const box = (...a) => part(g, ...a);
  const drum = (c, x, y, z, w, h) => box(c, x, y, z, w, h, w, "round");
  const belt = k === 1 || k === 6;
  if (belt) {
    for (const side of [-1, 1]) {
      for (const x of [-0.41, 0, 0.41]) {
        box(alloy, x, 0.135, side * 0.364, 0.105, 0.11, 0.043, "soft");
        drum(steel, x, 0.139, side * 0.392, 0.067, 0.026).rotation.x =
          Math.PI / 2;
      }
    }
    return;
  }
  for (const j of [-1, 1]) {
    box(steel, 0, 0.165, 0.45 * j, 0.83, 0.035, 0.03);
    box(rubber, 0, 0.08, 0.465 * j, 0.53, 0.06, 0.019);
    for (const d of [-1, 1]) {
      drum(alloy, d * 0.414, 0.194, 0.405 * j, 0.083, 0.052);
      drum(steel, d * 0.414, 0.225, 0.405 * j, 0.052, 0.019);
    }
    for (let n = 0; n < 4; n++)
      box(alloy, 0.199 + n * 0.039, 0.404, 0.391 * j, 0.019, 0.15, 0.017);
    box(signal, 0.081, 0.407, 0.407 * j, 0.039, 0.042, 0.02, "soft");
    box(steel, -0.245, 0.403, 0.413 * j, 0.019, 0.105, 0.018);
    box(steel, -0.03, 0.403, 0.413 * j, 0.015, 0.105, 0.018);
    box(alloy, 0.43, 0.313, 0.215 * j, 0.043, 0.226, 0.035);
    drum(steel, 0.369, 0.32, 0.16 * j, 0.044, 0.052);
  }
  box(rubber, -0.423, 0.391, 0, 0.024, 0.188, 0.56);
  for (let i = -2; i <= 2; i++)
    box(alloy, -0.445, 0.39 + i * 0.036, 0, 0.029, 0.016, 0.52);
  box(steel, 0.426, 0.21, 0, 0.067, 0.046, 0.41);
  if (k === 0) {
    box(alloy, 0, 0.57, 0, 0.59, 0.055, 0.59, "soft");
    for (const j of [-1, 1]) {
      drum(steel, 0.116, 0.8, 0.318 * j, 0.066, 0.46);
      drum(alloy, 0.116, 0.665, 0.318 * j, 0.112, 0.18);
      box(rubber, -0.16, 0.714, 0.368 * j, 0.12, 0.208, 0.018);
      for (let i = 0; i < 3; i++)
        box(
          gold,
          -0.16,
          0.65 + i * 0.065,
          0.382 * j,
          0.116,
          0.033,
          0.016,
        ).rotation.z = 0.38;
    }
    drum(rubber, -0.083, 1.189, 0, 0.376, 0.042);
    drum(alloy, -0.083, 1.22, 0, 0.32, 0.03);
    for (let j = -2; j <= 2; j++)
      box(
        rubber,
        -0.083,
        1.239,
        0.055 * j,
        0.278 - 0.027 * Math.abs(j),
        0.019,
        0.026,
      );
    for (let j of [-1, 1])
      box(steel, -0.112, 1.19, j * 0.286, 0.379, 0.022, 0.045);
    for (let i = 0; i < 4; i++)
      part(
        rotor,
        steel,
        0.13,
        0.6 + i * 0.09,
        0,
        0.178,
        0.071,
        0.084,
        "soft",
      ).rotation.y = i * 0.4;
  } else if (k === 2) {
    for (const j of [-1, 1]) {
      const z = j * 0.18;
      for (const y of [0.777, 0.936, 1.158])
        drum(steel, -0.18, y, z, 0.29 - (y - 0.77) * 0.095, 0.032);
      drum(rubber, -0.18, 1.29, z, 0.202, 0.021);
      drum(hot, -0.18, 1.306, z, 0.13, 0.014);
      box(alloy, 0, 0.647, 0.423 * j, 0.51, 0.117, 0.02, "soft");
      for (let i = -2; i <= 2; i++)
        box(hot, i * 0.089, 0.646, 0.437 * j, 0.046, 0.071, 0.014);
    }
    box(rubber, 0.174, 0.742, 0, 0.257, 0.042, 0.633, "soft");
    for (let j = -3; j <= 3; j++)
      box(steel, 0.174, 0.774, 0.081 * j, 0.214, 0.035, 0.036);
  } else if (k === 3) {
    for (const j of [-1, 1]) {
      box(steel, 0, 0.706, 0.418 * j, 0.873, 0.041, 0.038);
      for (let i = -3; i <= 3; i++)
        box(rubber, i * 0.092, 0.62, 0.465 * j, 0.064, 0.105, 0.011);
    }
    box(alloy, -0.13, 0.985, 0.016, 0.32, 0.077, 0.315, "soft");
    box(0xce9156, -0.13, 1.114, 0.016, 0.292, 0.22, 0.292, "soft");
    box(snow, -0.13, 1.115, 0.016, 0.068, 0.223, 0.302);
    box(0xa77045, -0.13, 1.115, 0.016, 0.302, 0.224, 0.044);
  } else if (k === 7) {
    drum(alloy, -0.33, 1.274, -0.3, 0.208, 0.117);
    drum(steel, -0.33, 1.34, -0.3, 0.156, 0.026);
    drum(signal, 0, 1.015, 0, 0.071, 0.042);
    for (let i = 0; i < 5; i++)
      box(steel, -0.38, 0.764 + i * 0.073, -0.3, 0.038, 0.025, 0.149);
  } else {
    for (const j of [-1, 1]) {
      drum(steel, 0.151, 0.861, 0.309 * j, 0.067, 0.405);
      drum(alloy, 0.151, 0.738, 0.309 * j, 0.105, 0.147);
      box(rubber, -0.08, 1.11, 0.402 * j, 0.56, 0.097, 0.019);
      for (let i = -2; i <= 2; i++)
        box(
          k === 4 ? gold : steel,
          i * 0.097 - 0.078,
          1.11,
          0.414 * j,
          0.053,
          0.099,
          0.013,
        ).rotation.z = -0.43;
      for (const dx of [-0.34, 0.18])
        drum(steel, dx, 1.21, 0.331 * j, 0.062, 0.041);
      box(alloy, -0.25, 0.922, 0.3 * j, 0.153, 0.074, 0.147);
    }
    drum(steel, -0.08, 1.29, 0, 0.36, 0.038);
    drum(rubber, -0.08, 1.32, 0, 0.285, 0.037);
    if (k === 4) {
      drum(alloy, -0.08, 1.362, 0, 0.215, 0.077);
      drum(steel, -0.08, 1.413, 0, 0.139, 0.029);
    } else {
      for (let i = 0; i < 4; i++)
        box(alloy, -0.08, 1.347, 0, 0.269, 0.022, 0.038).rotation.y =
          (i * Math.PI) / 4;
      drum(signal, -0.08, 1.371, 0, 0.078, 0.026);
      for (const j of [-1, 1]) {
        box(color, -0.34, 0.937, 0.358 * j, 0.139, 0.56, 0.132, "soft");
        box(steel, -0.34, 1.257, 0.358 * j, 0.121, 0.096, 0.133);
      }
    }
  }
}

// Merge fixed parts once per building type and finish. Rail switches and
// moving parts keep their individual transforms and names.
const templates = new Map();
function combineFixed(g) {
  const groups = new Map();
  for (const child of [...g.children]) {
    if (!child.isMesh || child.name) continue;
    const { roughness, metalness, emissive, color } = child.material;
    const id = [roughness, metalness, emissive.getHex()].join("/");
    if (!groups.has(id)) {
      const mat = finish(emissive.getHex() || 0xffffff);
      mat.color.setHex(0xffffff);
      Object.assign(mat, { roughness, metalness, vertexColors: true });
      groups.set(id, { mat, list: [] });
    }
    child.updateMatrix();
    const geom = child.geometry.index
      ? child.geometry.toNonIndexed()
      : child.geometry.clone();
    geom.applyMatrix4(child.matrix);
    const colors = new Float32Array(geom.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) color.toArray(colors, i);
    geom.setAttribute("color", new T.BufferAttribute(colors, 3));
    groups.get(id).list.push(geom);
    g.remove(child);
  }
  for (const { mat, list } of groups.values()) {
    const mesh = new T.Mesh(mergeVertices(mergeGeometries(list)), mat);
    mesh.castShadow = mesh.receiveShadow = true;
    g.add(mesh);
  }
}
export function machine(k, compact = false) {
  const id = compact ? "small" + k : k;
  if (!templates.has(id)) templates.set(id, makeMachine(k, compact));
  const g = templates.get(id).clone();
  return { g, rotor: g.getObjectByName("rotor") };
}
function makeMachine(k, compact) {
  const g = group(),
    rotor = group(g);
  const box = (...args) => part(g, ...args);
  const color = [
    gold,
    navy,
    0xf36137,
    teal,
    0x478afa,
    0x9564de,
    0xf6a12a,
    0xe8558c,
  ][k];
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
      box(
        i % 2 ? alloy : 0x536478,
        0.2 * i,
        0.199,
        0,
        0.178,
        0.029,
        0.592,
        "soft",
      );
    for (let i = -2; i < 2; i++)
      box(
        steel,
        0.2 * i + 0.1,
        0.19,
        0,
        0.043,
        0.581,
        0.043,
        "round",
      ).rotation.x = Math.PI / 2;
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
      box(glass, -0.11, 0.41, i * 0.405, 0.28, 0.069, 0.022);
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
    } else if (k === 7) {
      box(color, 0, 0.61, 0, 0.88, 0.15, 0.83, "soft");
      box(navy, 0, 0.73, 0, 0.71, 0.12, 0.71, "round");
      part(rotor, teal, 0, 0.82, 0, 0.62, 0.1, 0.62, "round");
      for (let j = 0; j < 4; j++)
        part(
          rotor,
          snow,
          0.22 * Math.sin(j * 1.57),
          0.91,
          0.22 * Math.cos(j * 1.57),
          0.11,
          0.12,
          0.11,
          "soft",
        );
      box(navy, -0.33, 0.98, -0.3, 0.12, 0.63, 0.12, "soft");
      box(color, -0.14, 1.24, -0.13, 0.6, 0.14, 0.17, "soft").rotation.y =
        -0.78;
      box(gold, 0, 1.13, 0, 0.17, 0.19, 0.17, "taper");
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
  if (!compact) fittings(g, k, rotor, color);
  else
    g.traverse((o) => {
      if (!o.isMesh) return;
      if (o.geometry === shape("soft") || o.geometry === shape("trim"))
        o.geometry = shape("box");
      if (o.geometry === shape("round")) o.geometry = shape("fastener");
    });
  rotor.name = "rotor";
  combineFixed(g);
  return g;
}
export function cargo(i) {
  const g = group();
  if (i >= 20) {
    const box = (...args) => part(g, ...args);
    if (i <= 22) {
      for (const j of [-1, 0, 1])
        box(
          [0xef5445, 0xb780ff, 0xe7f5ff][i - 20],
          j * 0.098,
          0,
          0,
          0.2,
          j ? 0.24 : 0.39,
          0.27,
          "gem",
        ).rotation.z = -j * 0.6;
    } else if (i === 23 || i === 25) {
      box(i === 23 ? 0x88c7d4 : 0xececf5, 0, 0, 0, 0.34, 0.17, 0.26, "soft");
      for (const x of [-0.08, 0.08])
        box(i === 23 ? teal : navy, x, 0.086, 0, 0.024, 0.018, 0.23);
    } else if (i === 24) {
      box(0xa96dd8, 0, 0, 0, 0.28, 0.24, 0.28, "round");
      box(snow, 0, 0.14, 0, 0.25, 0.08, 0.25, "round");
      box(snow, 0, 0, 0, 0.29, 0.05, 0.29, "round");
    } else if (i === 26) {
      for (const j of [-1, 1]) {
        box(0x94afbe, j * 0.16, 0, 0, 0.05, 0.13, 0.31);
        box(0xcde5ee, 0, 0, j * 0.13, 0.33, 0.13, 0.05);
      }
    } else if (i === 27) {
      box(navy, 0, 0, 0, 0.16, 0.31, 0.16, "round");
      for (let j = -2; j <= 2; j++)
        box(0xe5efff, 0, j * 0.05, 0, 0.31, 0.042, 0.31, "round");
    } else if (i === 28 || i === 30) {
      for (const x of i === 28 ? [0] : [-0.09, 0.09]) {
        box(0x27b597, x, 0, 0, i === 28 ? 0.23 : 0.17, 0.28, 0.2, "round");
        box(gold, x, 0.15, 0, 0.105, 0.05, 0.105, "round");
      }
      box(navy, 0, -0.04, 0, i === 28 ? 0.24 : 0.37, 0.07, 0.22, "soft");
    } else if (i === 32) {
      box(snow, 0, 0, 0, 0.31, 0.36, 0.26, "soft");
      box(teal, 0, 0.065, 0.14, 0.22, 0.09, 0.025);
      box(navy, 0, -0.12, 0.14, 0.21, 0.04, 0.025);
    } else {
      const h = i === 33 ? 0.09 : 0;
      if (i === 33) box(snow, 0, -0.045, 0, 0.32, 0.2, 0.25, "soft");
      box(i === 29 ? navy : snow, 0, h, 0, 0.42, 0.06, 0.31, "soft");
      for (let x = -1; x <= 1; x++)
        for (let z of [-1, 1])
          box(
            i === 29 ? 0x308ce5 : 0x364fc9,
            x * 0.128,
            h + 0.036,
            z * 0.07,
            0.112,
            0.02,
            0.12,
          );
    }
    return g;
  }
  if (i >= 12) {
    const box = (...args) => part(g, ...args);
    if (i === 12 || i === 13) {
      box(i === 12 ? 0xa0adc1 : teal, 0, 0, 0, 0.38, 0.1, 0.3, "soft");
      for (let z of [-0.1, 0, 0.1])
        box(i === 12 ? snow : gold, 0, 0.06, z, 0.31, 0.02, 0.025);
      if (i === 13) box(navy, 0, 0.092, 0, 0.16, 0.07, 0.15, "soft");
    } else if (i === 14) {
      for (let x of [-0.08, 0.08]) {
        box(x > 0 ? orange : teal, x, 0, 0, 0.15, 0.3, 0.15, "round");
        box(navy, x, 0.16, 0, 0.08, 0.04, 0.08, "round");
      }
    } else if (i === 16) {
      box(navy, 0, 0, 0, 0.3, 0.17, 0.3, "soft");
      box(0x54e5fe, 0, 0.09, 0, 0.19, 0.04, 0.19, "soft");
      for (let x of [-0.16, 0.16])
        for (let z of [-0.09, 0, 0.09]) box(gold, x, 0, z, 0.08, 0.07, 0.04);
    } else if (i === 19) {
      box(snow, 0, -0.05, 0, 0.22, 0.22, 0.18, "soft");
      box(teal, 0, 0.12, 0, 0.35, 0.18, 0.22, "soft");
      box(navy, 0, 0.12, 0.11, 0.28, 0.11, 0.03, "soft");
      for (let x of [-0.074, 0.074]) box(gold, x, 0.12, 0.13, 0.04, 0.04, 0.02);
      for (let x of [-0.13, 0.13])
        box(navy, x, -0.13, 0, 0.07, 0.14, 0.16, "soft");
    } else {
      box(navy, 0, -0.04, 0, 0.41, 0.08, 0.21, "soft");
      for (let x of [-0.13, 0.13])
        for (let z of [-0.117, 0.117])
          box(navy, x, -0.08, z, 0.11, 0.07, 0.11, "round").rotation.x =
            Math.PI / 2;
      if (i === 15) {
        for (let z of [-0.08, 0.08]) box(gold, 0, 0.013, z, 0.4, 0.05, 0.04);
      } else {
        box(
          i === 17 ? orange : teal,
          -0.07,
          0.081,
          0,
          0.26,
          0.18,
          0.22,
          "soft",
        );
        box(snow, 0.137, 0.065, 0, 0.14, 0.14, 0.2, "soft");
        box(0x4899c4, 0.14, 0.09, 0, 0.15, 0.058, 0.21);
        if (i === 18) box(gold, 0.14, 0.17, 0, 0.09, 0.06, 0.09, "round");
      }
    }
    return g;
  }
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
    part(g, 0x24ccff, 0, 0.074, 0, 0.28, 0.13, 0.28, "sphere");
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
    part(g, glass, 0, -0.073, 0.104, 0.103, 0.097, 0.097, "sphere");
    part(g, signal, 0, 0.087, 0, 0.067, 0.029, 0.042, "soft");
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
  if (i < 2) part(g, color, 0, 0, 0, 0.34, 0.32, 0.33, "stone");
  else if (i < 4) part(g, color, 0, 0, 0, 0.32, 0.17, 0.26, "soft");
  else if (i === 4) {
    part(g, gold, 0, 0, 0, 0.331, 0.117, 0.331, "round");
    part(g, steel, 0, 0.061, 0, 0.188, 0.058, 0.188, "round");
    part(g, rubber, 0, 0.095, 0, 0.099, 0.011, 0.099, "round");
    for (let j = 0; j < 6; j++)
      part(g, gold, 0, 0, 0, 0.41, 0.107, 0.057, "soft").rotation.y =
        (j * Math.PI) / 6;
  } else if (i === 5) {
    for (const y of [-0.131, 0.131])
      part(g, alloy, 0, y, 0, 0.327, 0.034, 0.327, "round");
    for (let j = -2; j <= 2; j++)
      part(
        g,
        j % 2 ? 0xfa8a48 : 0xdf672b,
        0,
        j * 0.046,
        0,
        0.295,
        0.045,
        0.295,
        "round",
      );
    part(g, rubber, 0, 0.152, 0, 0.116, 0.02, 0.116, "round");
  } else {
    part(g, 0x626be3, 0, 0, 0, 0.283, 0.26, 0.283, "round").rotation.z =
      Math.PI / 2;
    for (const x of [-0.128, -0.055, 0.055, 0.128])
      part(
        g,
        x === 0.128 ? steel : alloy,
        x,
        0,
        0,
        0.31,
        0.029,
        0.31,
        "round",
      ).rotation.z = Math.PI / 2;
    part(g, steel, 0.18, 0, 0, 0.101, 0.098, 0.101, "round").rotation.z =
      Math.PI / 2;
    part(g, navy, 0, -0.138, 0, 0.284, 0.038, 0.29, "soft");
  }
  return g;
}
