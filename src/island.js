import { natureDetail } from "./nature.js";
import { alloy, steel, rubber, glass } from "./finish.js";
import { landscape } from "./landscape.js";
import { key, dirs, bounds, plain } from "./terrain.js";
const stones = {
  0: [0x637189, 0xa4b4c7, 0x788ca6, 0x434c61],
  1: [0xdd873f, 0xac5534, 0xecaa69, 0xc66531],
  7: [0x46e6ea, 0x8cffff, 0x48bcf4, 0xe0ffff],
  20: [0xbb4537, 0xb5533e, 0xdd8067, 0x913726],
  21: [0x9764df, 0xc787fe, 0xf3d7ff, 0x8156ce],
  22: [0xf5fafc, 0xb4ccda, 0xe4eff1, 0xcfcbd9],
};
import { part, group, navy, snow, orange, teal, batch } from "./models.js";
export function island(scene, { land, deposits, seed: mapSeed }) {
  let seed = mapSeed || 991;
  function rand() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  const pick = (a) => a[Math.floor(rand() * a.length)];
  const ground = group(scene),
    grid = group(scene);
  const wood = 0xab6c45,
    red = 0xfa503b;
  const centers = deposits,
    cover = new Map();
  for (let x = -bounds; x <= bounds; x++)
    for (let z = -bounds; z <= bounds; z++) {
      const r = land(x, z);
      if (r === -2) continue;
      const clear = plain(x, z);
      const edge = dirs.some(([a, b]) => land(x + a, z + b) === -2);
      if (edge && rand() < 0.54) {
        const [u, v] = dirs.find(([u, v]) => land(x + u, z + v) === -2);
        const scale = rand() * 0.55 + 0.23;
        part(
          ground,
          0xaaa493,
          x + u * 1.12 + rand() * 0.33 - 0.16,
          -0.36,
          z + v * 1.12 + rand() * 0.33 - 0.16,
          scale,
          scale * 0.69,
          scale * 0.88,
          "stone",
        );
      }
      const tile = group(ground, x, 0, z);
      tile.userData.tile = key(x, z);
      if (r >= 0) {
        const main = centers.some(([a, b]) => x === a && z === b);
        cover.set(key(x, z), 0.8);
        const crystal = r === 7 || r === 21;
        for (let n = 0; n < 14; n++) {
          const size = n < 4 ? 0.4 + rand() * 0.22 : 0.09 + rand() * 0.23;
          const h =
            size *
            (main ? 1.29 : 0.87) *
            (crystal ? 1.56 : 1) *
            (0.68 + rand() * 0.62);
          const angle = n * 2.399,
            rad = n < 4 ? 0.24 : 0.25 + rand() * 0.32;
          const stone = part(
            tile,
            pick(stones[r]),
            Math.cos(angle) * rad,
            h * 0.2,
            Math.sin(angle) * rad,
            size,
            h,
            size * (0.66 + rand() * 0.46),
            crystal && n < 7 ? "quartz" : "stone",
          );
          stone.rotation.y = rand() * 6.28;
          stone.rotation.z = rand() * 0.75 - 0.375;
        }
      } else {
        const dist = Math.hypot(x, z);
        if (
          (edge && rand() < 0.62) ||
          (!clear &&
            rand() < (Math.abs(x) >= 14 || Math.abs(z) > 20 ? 0.31 : 0.06))
        ) {
          cover.set(key(x, z), 0.95);
          const h = 1.05 + rand() * 1.47;
          const pine = rand() < (z > 8 ? 0.2 : 0.59);
          const hue = pine
            ? pick([0x428452, 0x286d58, 0x4c8a50, 0x357b5e])
            : z > 8
              ? pick([0xffac9b, 0xee91a7, 0xffcdb4, 0xc46883, 0x829d38])
              : pick([0x83b044, 0xc5bb43, 0x54a44b, 0x8aa83d, 0x42964e]);
          const width = pine ? 0.74 + h * 0.27 : 0.71 + h * 0.26;
          part(tile, 0x705339, 0, h * 0.32, 0, 0.114, h * 0.64, 0.114, "taper");
          part(
            tile,
            hue,
            0,
            0,
            0,
            width,
            h,
            width,
            pine ? "pine" : "crown",
          ).rotation.y = rand() * 6.28;
          if (!pine)
            for (const d of [-1, 1])
              part(
                tile,
                wood,
                d * 0.12,
                h * 0.405,
                0,
                0.055,
                h * 0.32,
                0.055,
                "taper",
              ).rotation.z = -d * 0.58;
          part(tile, 0x719737, 0.29, -0.112, -0.31, 0.47, 0.42, 0.45, "shrub");
        } else if (!clear && dist > 5 && rand() < 0.13) {
          for (let n = 0; n < 3; n++)
            part(
              tile,
              pick([0x739934, 0x86ad44, 0x5d9444]),
              rand() * 0.54 - 0.27,
              -0.14,
              rand() * 0.4 - 0.2,
              0.47,
              0.3 + rand() * 0.43,
              0.5,
              "shrub",
            );
        } else if (rand() < (clear ? 0.13 : 0.38)) {
          let a = rand() - 0.5,
            b = rand() - 0.5,
            flower = rand() < 0.32;
          for (let n = 0; n < 3; n++) {
            let u = a + rand() * 0.32 - 0.16,
              v = b + rand() * 0.32 - 0.16;
            part(tile, 0x79bf3f, u, 0.05, v, 0.04, 0.13, 0.038).rotation.z =
              rand() - 0.5;
            if (flower)
              part(
                tile,
                n === 1 ? 0xffba22 : snow,
                u,
                0.14,
                v,
                0.1,
                0.07,
                0.1,
                "rock",
              );
          }
        }
      }
      for (let a of [0, 1])
        part(
          grid,
          0xe0ffa5,
          x + 0.5 * a,
          0.013,
          z + 0.5 * (1 - a),
          a ? 0.019 : 1,
          0.01,
          a ? 1 : 0.019,
        );
    }
  // Tidal shallows and a working light on the east breakwater.
  const coast = landscape(scene, land, cover);
  const light = group(ground, 16, -0.36, -1.7);
  part(light, 0x969483, 0, 0, 0, 2.2, 0.94, 2.2, "stone");
  for (let i = 0; i < 13; i++) {
    const a = i * 2.4;
    part(
      light,
      i % 2 ? 0x857e73 : 0xb6ac99,
      0.91 * Math.cos(a),
      -0.023,
      0.9 * Math.sin(a),
      0.59,
      0.52,
      0.56,
      "stone",
    ).rotation.y = a;
  }
  part(light, snow, 0, 0.5, 0, 1.37, 0.22, 1.37, "round");
  for (let n = 0; n < 4; n++)
    part(
      light,
      n % 2 ? red : snow,
      0,
      0.83 + 0.48 * n,
      0,
      1 - 0.107 * n,
      0.49,
      1 - 0.107 * n,
      "round",
    );
  for (let j = 0; j < 12; j++) {
    const a = (j * Math.PI) / 6;
    part(
      light,
      steel,
      Math.sin(a) * 0.46,
      2.711,
      Math.cos(a) * 0.46,
      0.022,
      0.221,
      0.022,
      "round",
    );
    if (j % 3 === 0) {
      const w = part(
        light,
        glass,
        Math.sin(a) * 0.355,
        1.85,
        Math.cos(a) * 0.355,
        0.13,
        0.21,
        0.037,
        "soft",
      );
      w.rotation.y = a;
    }
  }
  for (let i = 0; i < 12; i++) {
    const a = ((i + 0.5) * Math.PI) / 6;
    part(
      light,
      navy,
      0.444 * Math.sin(a),
      2.819,
      0.444 * Math.cos(a),
      0.258,
      0.03,
      0.032,
    ).rotation.y = a;
  }
  part(light, navy, 0, 2.55, 0, 1, 0.15, 1, "round");
  part(light, 0xffdd52, 0, 2.81, 0, 0.58, 0.45, 0.58, "round");
  for (let i of [-1, 1])
    for (let j of [-1, 1])
      part(light, navy, i * 0.23, 2.8, j * 0.23, 0.06, 0.44, 0.06);
  part(light, red, 0, 3.24, 0, 1, 0.49, 1, "cone");
  part(light, navy, 0, 3.54, 0, 0.065, 0.36, 0.065);
  for (let n = 0; n < 9; n++)
    part(ground, 0xd89354, 14.58 + n * 0.21, -0.15, -0.23, 0.198, 0.14, 0.83);
  for (let x of [14.8, 16.2])
    for (let z of [-0.65, 0.2])
      part(ground, wood, x, -0.26, z, 0.14, 0.77, 0.14, "round");
  const boat = group(scene, -16.5, -0.43, 5.3);
  boat.rotation.y = -0.41;
  part(boat, red, 0, 0.04, 0, 0.99, 0.4, 2.05, "soft");
  part(boat, snow, 0, 0.22, 0, 1, 0.15, 2, "soft");
  part(boat, wood, 0, 0.32, 0, 0.8, 0.1, 1.83, "soft");
  part(boat, snow, 0, 0.55, -0.24, 0.73, 0.52, 0.8, "soft");
  part(boat, navy, 0, 0.64, -0.24, 0.75, 0.19, 0.82);
  for (const side of [-1, 1]) {
    for (const z of [-0.65, 0.02, 0.64]) {
      part(
        boat,
        rubber,
        0.503 * side,
        0.168,
        z,
        0.047,
        0.215,
        0.215,
        "round",
      ).rotation.z = Math.PI / 2;
      part(
        boat,
        steel,
        0.534 * side,
        0.168,
        z,
        0.024,
        0.09,
        0.09,
        "round",
      ).rotation.z = Math.PI / 2;
    }
    for (const z of [-0.6, -0.35, -0.1, 0.14])
      part(boat, snow, side * 0.38, 0.65, z, 0.026, 0.205, 0.027);
    for (const z of [0.34, 0.64, 0.91])
      part(boat, steel, 0.421 * side, 0.432, z, 0.024, 0.292, 0.024, "round");
    part(boat, steel, 0.421 * side, 0.585, 0.623, 0.034, 0.036, 0.65);
  }
  part(boat, orange, 0, 0.431, 0.599, 0.448, 0.448, 0.195, "ring").rotation.x =
    Math.PI / 2;
  part(boat, alloy, 0, 0.986, -0.07, 0.248, 0.119, 0.248, "round");
  part(boat, snow, 0, 1.076, -0.07, 0.282, 0.14, 0.282, "sphere");
  part(boat, teal, 0, 0.85, -0.24, 0.9, 0.18, 1, "soft");
  part(boat, navy, 0, 1.13, -0.48, 0.09, 0.59, 0.09);
  part(boat, orange, 0.185, 1.32, -0.48, 0.36, 0.22, 0.035);
  const birds = [];
  for (let j = 0; j < 5; j++) {
    let g = group(scene);
    part(g, snow, 0, 0, 0, 0.29, 0.082, 0.103, "sphere");
    part(g, orange, 0.153, 0.012, 0, 0.066, 0.03, 0.034, "sphere");
    for (const i of [-1, 1]) {
      part(
        g,
        snow,
        0.02,
        0.042,
        0.145 * i,
        0.117,
        0.042,
        0.331,
        "sphere",
      ).rotation.x = -i * 0.36;
      part(
        g,
        0xe1e7ee,
        -0.033,
        0.08,
        0.376 * i,
        0.098,
        0.032,
        0.24,
        "sphere",
      ).rotation.y = -i * 0.38;
      part(g, navy, -0.094, 0.066, 0.49 * i, 0.071, 0.023, 0.079, "sphere");
    }
    birds.push(g);
  }
  boat.traverse((o) => o.layers.set(1));
  birds.forEach((b) => b.traverse((o) => o.layers.set(1)));
  batch(grid);
  const show = batch(ground);
  return {
    show,
    setDistant: natureDetail(ground),
    grid,
    centers,
    dispose: coast.dispose,
    animate(t) {
      coast.update(t);
      boat.position.y = -0.43 + Math.sin(t * 2) * 0.042;
      boat.rotation.z = Math.sin(t * 1.7) * 0.06;
      birds.forEach((b, i) => {
        const a = t * 0.12 + i * 1.36;
        b.position.set(18 * Math.sin(a), 2.7 + i * 0.32, 23 * Math.cos(a));
        b.rotation.y = Math.atan2(23 * Math.sin(a), 18 * Math.cos(a));
        b.rotation.z = Math.sin(t * 3 + i) * 0.2;
      });
    },
  };
}
