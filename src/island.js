import * as T from "three";
import { key, dirs, bounds, plain } from "./terrain";
const stones = {
  0: [0x697e9b, 0xb1cee0, 0x8aaaca, 0x526b83],
  1: [0xfd9147, 0xdd6533, 0xffb666, 0xef7839],
  7: [0x46e6ea, 0x8cffff, 0x48bcf4, 0xe0ffff],
  20: [0xc53a48, 0xe6574d, 0xff8972, 0xa22f39],
  21: [0x9764df, 0xc787fe, 0xf3d7ff, 0x8156ce],
  22: [0xf5fafc, 0xb4ccda, 0xe4eff1, 0xcfcbd9],
};
import { part, group, navy, snow, orange, teal, batch } from "./models";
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
  const centers = deposits;
  for (let x = -bounds; x <= bounds; x++)
    for (let z = -bounds; z <= bounds; z++) {
      const r = land(x, z);
      if (r === -2) continue;
      const clear = plain(x, z);
      const edge = dirs.some(([a, b]) => land(x + a, z + b) === -2);
      if (edge) {
        part(ground, 0x80e4de, x, -0.54, z, 2.05, 0.04, 2.05, "soft");
        part(ground, 0xffe3a1, x, -0.43, z, 1.42, 0.26, 1.42, "soft");
        if (rand() < 0.42)
          part(
            ground,
            0xbeb7a1,
            x + rand() - 0.5,
            -0.27,
            z + rand() - 0.5,
            0.86,
            0.48,
            0.78,
            "rock",
          );
      }
      if (edge) part(ground, 0xcc9763, x, -0.24, z, 1, 0.29, 1);
      let c = pick([0x9bd761, 0xa1db65, 0xa5dc67, 0x9ed863, 0xa2da62]);
      part(ground, c, x, -0.075, z, 1, 0.15, 1);
      const tile = group(ground, x, 0, z);
      tile.userData.tile = key(x, z);
      if (r >= 0) {
        const main = centers.some(([a, b]) => x === a && z === b);
        part(tile, stones[r][1], 0, 0.009, 0, 0.96, 0.035, 0.96, "soft");
        for (let n = 0; n < 9; n++) {
          const h = (0.2 + rand() * 0.38) * (main ? 1.55 : 0.94);
          const o = part(
            tile,
            pick(stones[r]),
            ((n % 3) - 1) * 0.285,
            h * 0.24,
            (Math.floor(n / 3) - 1) * 0.29,
            0.38,
            r === 7 || r === 21 ? h * 1.4 : h,
            0.39,
            "gem",
          );
          o.rotation.y = rand() * 4;
          o.rotation.z = rand() - 0.5;
        }
      } else {
        const dist = Math.hypot(x, z);
        if (
          (edge && rand() < 0.62) ||
          (!clear &&
            rand() < (Math.abs(x) >= 14 || Math.abs(z) > 20 ? 0.31 : 0.06))
        ) {
          const h = 0.85 + rand() * 1.32;
          if (z < -6 && x < 4 && x > -5 && (edge || z > -9)) {
            part(tile, 0x91a590, 0, 0.17, 0, 1.55, h, 1.5, "rock");
            part(tile, 0x78bb4e, 0, 0.38, 0, 1.49, h * 0.92, 1.43, "rock");
          } else {
            part(tile, wood, 0, 0.26, 0, 0.16, 0.62, 0.16, "round");
            if (rand() < (z > 8 ? 0.23 : 0.65)) {
              const shades = pick([
                [0x238d65, 0x36ae65, 0x66c855],
                [0x238273, 0x239b79, 0x38b776],
                [0x539d38, 0x79ba30, 0xa4d433],
              ]);
              for (let n = 0; n < 3; n++)
                part(
                  tile,
                  shades[n],
                  0,
                  0.18 + h * (0.33 + n * 0.212),
                  0,
                  0.96 - n * 0.18,
                  h * 0.56,
                  0.96 - n * 0.18,
                  "cone",
                );
            } else {
              let col =
                z > 8
                  ? pick([0xffac9b, 0xff8c98, 0xffcdb4, 0xea89b1])
                  : pick([0x73c837, 0xffb83b, 0x3ab563, 0xb6d83e, 0x36be83]);
              part(tile, col, 0, h * 0.6, 0, 1.1, h * 0.8, 1.07, "rock");
              part(tile, col, 0.3, h * 0.45, 0.24, 0.64, 0.75, 0.69, "rock");
            }
          }
          part(tile, 0x66b632, 0.29, 0.12, -0.31, 0.52, 0.48, 0.5, "rock");
        } else if (!clear && dist > 5 && rand() < 0.13) {
          for (let n = 0; n < 3; n++)
            part(
              tile,
              pick([0x61b537, 0x81c62f, 0x48b858]),
              rand() * 0.54 - 0.27,
              0.12,
              rand() * 0.4 - 0.2,
              0.47,
              0.3 + rand() * 0.43,
              0.5,
              "rock",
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
        for (let j = 0; j < (clear ? 1 : 3); j++)
          part(
            tile,
            pick([0xbce775, 0x8ece52]),
            rand() - 0.5,
            0.004,
            rand() - 0.5,
            0.05 + rand() * 0.12,
            0.006,
            0.05,
          );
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
  let sea = part(scene, 0x54cde5, 0, -0.585, 0, 480, 0.1, 480);
  sea.material = new T.MeshBasicMaterial({ color: 0x50cce4 });
  for (let i = 0; i < 650; i++) {
    const x = 82 * rand() - 41,
      z = 82 * rand() - 41;
    if (land(Math.round(x), Math.round(z)) !== -2) continue;
    part(
      ground,
      pick([0x87e4f5, 0x97e9fa, 0x53c9ea]),
      x,
      -0.514,
      z,
      0.14 + rand() * 0.73,
      0.01,
      0.034 + rand() * 0.05,
    );
  }
  const light = group(ground, 16, -0.36, -1.7);
  part(light, 0x99a6a0, 0, 0, 0, 2.5, 1.06, 2.35, "rock");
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
  part(boat, teal, 0, 0.85, -0.24, 0.9, 0.18, 1, "soft");
  part(boat, navy, 0, 1.13, -0.48, 0.09, 0.59, 0.09);
  part(boat, orange, 0.185, 1.32, -0.48, 0.36, 0.22, 0.035);
  const birds = [];
  for (let j = 0; j < 5; j++) {
    let g = group(scene);
    for (let i of [-1, 1])
      part(g, snow, 0.02, 0, 0.155 * i, 0.105, 0.047, 0.34).rotation.x =
        i * 0.38;
    birds.push(g);
  }
  boat.traverse((o) => o.layers.set(1));
  birds.forEach((b) => b.traverse((o) => o.layers.set(1)));
  batch(grid);
  const show = batch(ground);
  return {
    show,
    grid,
    centers,
    animate(t) {
      boat.position.y = -0.43 + Math.sin(t * 2) * 0.042;
      boat.rotation.z = Math.sin(t * 1.7) * 0.06;
      birds.forEach((b, i) => {
        const a = t * 0.12 + i * 1.36;
        b.position.set(18 * Math.sin(a), 2.7 + i * 0.32, 23 * Math.cos(a));
        b.rotation.y = a;
        b.rotation.z = Math.sin(t * 3 + i) * 0.2;
      });
    },
  };
}
