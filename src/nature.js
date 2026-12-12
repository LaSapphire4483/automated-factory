import * as T from "three";
import { grain } from "./landscape.js";

// One shared botanical mesh per species. Branch sprays and leaf clusters
// carry their own light gradient; instancing adds each tree's seasonal tint.
export function crown(pine, shrub = false, distant = false) {
  let seed = pine ? 315 : 812;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const pos = [],
    norm = [],
    tint = [];
  function vertex(x, y, z, n, f) {
    pos.push(x, y, z);
    norm.push(...n);
    tint.push(f * (0.74 + y * 0.46), f, f * (1.1 - 0.22 * y));
  }
  function spray(x, y, z, angle, r, w, dy, f) {
    const a = Math.cos(angle),
      b = Math.sin(angle);
    const normal = new T.Vector3(a * 0.62, 0.5 + rand() * 0.47, b * 0.62)
      .normalize()
      .toArray();
    const base = () => vertex(x, y, z, normal, f * 0.48);
    const tip = () => vertex(x + a * r, y + dy, z + b * r, normal, f * 1.17);
    const side = (t) =>
      vertex(
        x + a * r * 0.59 - b * w * t,
        y + dy * 0.6 + w * 0.35,
        z + b * r * 0.59 + a * w * t,
        normal,
        f,
      );
    base();
    side(1);
    tip();
    base();
    tip();
    side(-1);
  }
  if (pine) {
    for (let layer = 0; layer < 12; layer += distant ? 2 : 1) {
      const level = layer / 12;
      for (let i = 0; i < 11; i++) {
        const angle = i * 2.4 + layer * 1.3;
        const r = (0.3 + rand() * 0.19) * (1 - 0.85 * level),
          y = 0.22 + level * 0.78 + rand() * 0.05;
        const f = (0.49 + level * 0.63) * (0.63 + rand() * 0.67);
        spray(0, y, 0, angle, r, r * (distant ? 0.67 : 0.45), -r * 0.24, f);
        if (distant) continue;
        for (const side of [-1, 1])
          for (const j of [0.38, 0.64]) {
            spray(
              Math.cos(angle) * r * j,
              y - r * j * 0.16,
              Math.sin(angle) * r * j,
              angle + side * (rand() * 0.34 + 0.42),
              r * 0.51,
              r * 0.145,
              r * (rand() * 0.26 - 0.13),
              f * (1 + rand() * 0.27),
            );
          }
      }
    }
  } else {
    for (let j = 0; j < 17; j += distant && shrub ? 3 : 1) {
      const a = j * 2.4,
        rad = (0.27 + rand() * 0.15) * Math.sqrt(j / 17);
      const cx = Math.cos(a) * rad,
        cz = Math.sin(a) * rad,
        cy = 0.87 - j * 0.022 + rand() * 0.105;
      const bulb = 0.145 + rand() * 0.12;
      for (let i = 0; i < (distant ? 6 : shrub ? 12 : 55); i++) {
        const angle = i * 2.4,
          v = rand() * 2 - 1;
        const radius = bulb * Math.sqrt(1 - v * v) * (0.42 + rand() * 0.57);
        const f = (0.54 + rand() * 0.83) * (0.74 + v * 0.38) * (cy + 0.36);
        spray(
          cx + Math.cos(angle) * radius,
          cy + v * bulb * 0.54,
          cz + Math.sin(angle) * radius,
          angle,
          (distant ? 0.155 : shrub ? 0.11 : 0.067) + rand() * 0.09,
          (distant ? 0.125 : shrub ? 0.078 : 0.043) + rand() * 0.039,
          rand() * 0.14 - 0.075,
          f,
        );
      }
    }
  }
  const g = new T.BufferGeometry();
  for (const [name, values] of [
    ["position", pos],
    ["normal", norm],
    ["color", tint],
  ])
    g.setAttribute(name, new T.Float32BufferAttribute(values, 3));
  g.userData.surface = "leaves";
  g.userData.pine = pine;
  g.userData.shrub = shrub;
  return g;
}

export function outcrop(crystal, distant = false) {
  const geom = crystal
    ? new T.CylinderGeometry(0.195, 0.39, 1, 6, distant ? 1 : 2)
    : new T.IcosahedronGeometry(0.53, distant ? 0 : 1);
  const p = geom.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    const k = 1 + 0.18 * Math.cos(13 * x + 6 * z) * Math.sin(y * 7 + z * 9 + 2);
    p.setXYZ(
      i,
      x * k + 0.13 * y,
      crystal ? y + x * 0.61 : y * (1 + 0.2 * Math.cos(7 * z + 3 * x)),
      z * k,
    );
  }
  geom.computeVertexNormals();
  geom.userData.surface = crystal ? "quartz" : "stone";
  return geom;
}

export function naturalFinish(type) {
  if (type === "leaves") {
    const mat = new T.MeshLambertMaterial({
      vertexColors: true,
      side: T.DoubleSide,
    });
    mat.shadowSide = T.DoubleSide;
    mat.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
       totalEmissiveRadiance += diffuseColor.rgb*vec3(.113,.12,.081);
     `,
      );
    };
    return mat;
  }
  const mat = new T.MeshStandardMaterial({
    roughness: type === "quartz" ? 0.29 : 0.76,
    metalness: type === "quartz" ? 0.17 : 0.06,
  });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.grainMap = { value: grain() };
    shader.vertexShader =
      "varying vec3 cliff;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\ncliff=position;",
      );
    shader.fragmentShader =
      "varying vec3 cliff;uniform sampler2D grainMap;\n" +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
     vec2 coord=cliff.xz+cliff.y*vec2(.36,.68);
     vec4 stone=texture2D(grainMap,coord*.67);
     float relief=stone.g*.55+stone.b*.26+stone.r*.19;
     float seam=1.-smoothstep(.006,.052,abs(stone.r-.55+stone.g*.18));
     diffuseColor.rgb*= (.82+cliff.y*.58)*(.44+relief*1.11);
     diffuseColor.rgb+=vec3(.14,.115,.09)*seam*stone.b;
   `,
      );
  };
  return mat;
}

// Share one lighter mesh per species across islands. Keep the original
// instance matrices, hidden tiles and seasonal colours intact.
const distantMeshes = new WeakMap();
export function natureDetail(root) {
  const sets = [];
  root.traverse((o) => {
    const geometry = o.geometry;
    if (!geometry?.userData.surface) return;
    const { surface, pine, shrub } = geometry.userData;
    if (!distantMeshes.has(geometry))
      distantMeshes.set(
        geometry,
        surface === "leaves"
          ? crown(pine, shrub, true)
          : outcrop(surface === "quartz", true),
      );
    sets.push([o, geometry, distantMeshes.get(geometry)]);
  });
  return (distant) => {
    for (const [mesh, near, far] of sets) mesh.geometry = distant ? far : near;
  };
}
