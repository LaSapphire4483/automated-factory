export const dirs = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
];
export const key = (x, z) => x + "," + z;
export const bounds = 28;
export const deposits = [
  [-4, -2, 0],
  [-4, 2, 1],
  [5, -4, 1],
  [6, 3, 0],
  [-7, -4, 1],
  [1, 7, 0],
  [-4, -11, 7],
  [0, -14, 1],
  [4, -11, 0],
  [4, 11, 7],
  [0, 14, 1],
  [-4, 11, 0],
];
export function land(x, z) {
  const original =
    x * x + z * z <=
      94 + 10 * Math.sin(z * 0.9 + x * 0.4) + 6 * Math.cos(z * 0.7 - x) &&
    !(x <= -7 && z > 2) &&
    !(x >= 7 && z < 1 && z > -4);
  const peninsula = x * x + (Math.abs(z) - 11) ** 2 <= 43 + 3 * Math.cos(x + z);
  if (!original && !peninsula) return -2;
  for (const [a, b, i] of deposits)
    if ((x - a) ** 2 + (z - b) ** 2 <= 1) return i;
  return -1;
}
// Seed 0 preserves the exact shoreline and mine positions in pre-v0.3 saves.
export const maxSeed = 999999999;
export const randomSeed = () => 1 + Math.floor(Math.random() * maxSeed);
export function previousIsland(seed) {
  if (!Number.isInteger(seed) || seed < 0 || seed > maxSeed)
    throw Error("无效的地图种子");
  if (seed === 0) return { seed, land, deposits };
  let state = seed;
  function next() {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  }
  const int = (min, max) => min + Math.floor(next() * (max - min + 1));
  const cells = new Set();
  // Overlapping coastal lobes keep space for long lines while changing the bays.
  const lobes = [[0, 0, int(8, 10), int(7, 9)]];
  for (const sign of [-1, 1]) {
    lobes.push([int(-4, 4), sign * 11, int(6, 9), int(5, 7)]);
    lobes.push([int(-5, 5), sign * 6, int(5, 9), int(4, 7)]);
    lobes.push([int(-7, 7), sign * int(9, 14), int(3, 6), int(3, 5)]);
  }
  const phase = next() * 6.28;
  for (let x = -12; x <= 12; x++)
    for (let z = -18; z <= 18; z++) {
      // Keep the eastern pier and western fishing boat in open water.
      if ((x >= 7 && z >= -3 && z <= 0) || (x <= -7 && z >= 4 && z <= 7))
        continue;
      const edge =
        1 +
        0.16 * Math.sin(0.75 * x + z * 0.63 + phase) +
        0.12 * Math.cos(z * 1.1 - x * 0.5 + phase) +
        0.15 * (next() - 0.5);
      if (
        (Math.abs(x) <= 6 && Math.abs(z) <= 4) ||
        (Math.abs(x) <= 2 && Math.abs(z) <= 13) ||
        lobes.some(
          ([a, b, w, h]) => ((x - a) / w) ** 2 + ((z - b) / h) ** 2 <= edge,
        )
      )
        cells.add(key(x, z));
    }
  const connected = new Set([key(0, 0)]);
  for (const id of connected) {
    const [x, z] = id.split(",").map(Number);
    for (const [dx, dz] of dirs) {
      const neighbor = key(x + dx, z + dz);
      if (cells.has(neighbor)) connected.add(neighbor);
    }
  }
  const ore = new Map(),
    centers = [];
  function deposit(x, z, type) {
    centers.push([x, z, type]);
    for (const [dx, dz] of [[0, 0], ...dirs])
      ore.set(key(x + dx, z + dz), type);
  }
  // Two deposits face a guaranteed clear eastbound starting area.
  const sign = next() < 0.5 ? 1 : -1;
  deposit(int(-5, -3), sign * int(2, 3), 0);
  deposit(int(-5, -3), -sign * int(2, 3), 1);
  function scatter(minZ, maxZ, types, minX = -11) {
    const candidates = [];
    for (let z = minZ; z <= maxZ; z++)
      for (let x = minX; x <= 11; x++) {
        if (
          connected.has(key(x, z)) &&
          dirs.every(([a, b]) => connected.has(key(x + a, z + b)))
        )
          candidates.push([x, z]);
      }
    for (const type of types) {
      // Favour broad spacing without restricting ore to fixed locations.
      let best,
        score = -1;
      for (const [x, z] of candidates) {
        const d = Math.min(
          ...centers.map(([a, b]) => (x - a) ** 2 + (z - b) ** 2),
        );
        if (d < 9) continue;
        const rating = Math.min(42, d) * (0.55 + next());
        if (rating > score) {
          best = [x, z];
          score = rating;
        }
      }
      if (best) deposit(...best, type);
    }
  }
  scatter(-5, 5, [7, 1, 0], 3);
  for (const side of [-1, 1]) {
    const order = next() < 0.5 ? [7, 0, 1] : [7, 1, 0];
    scatter(side < 0 ? -16 : 9, side < 0 ? -9 : 16, [
      ...order,
      order[int(0, 2)],
    ]);
  }
  return {
    seed,
    deposits: centers,
    land: (x, z) => ore.get(key(x, z)) ?? (connected.has(key(x, z)) ? -1 : -2),
  };
}

// A seed identifies the coastline. Older factories retain their original ore
// underneath the expansion, including any deposits covered by machinery.
export const ores = [0, 1, 7, 20, 21, 22];
export const oreColors = {
  0: "#52688e",
  1: "#ef7a28",
  7: "#18bfd4",
  20: "#ce414a",
  21: "#9860dc",
  22: "#a0b5cf",
};
export const plain = (x, z) => Math.abs(x) <= 8 && Math.abs(z) <= 19;
export function terrain(seed, layout = seed === 0 ? 3 : 5) {
  if (
    !Number.isInteger(seed) ||
    seed < 0 ||
    seed > maxSeed ||
    ![3, 4, 5].includes(layout)
  )
    throw Error("地图版本或种子无效");
  const original = layout === 3 ? previousIsland(seed) : null;
  let state = (seed ^ 0x872a3421) >>> 0;
  function rand(n) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return Math.floor((state / 4294967296) * n);
  }
  const width = 37;
  const tiles = new Int8Array(width * (2 * bounds + 1)).fill(-2);
  const index = (x, z) => (z + bounds) * width + x + 18;
  const land = (x, z) =>
    Math.abs(x) > 18 || Math.abs(z) > bounds ? -2 : tiles[index(x, z)];
  const centers = original ? [...original.deposits] : [];
  const phase = rand(628) / 100;
  const north = 24 + rand(5),
    south = 24 + rand(5);
  // Contiguous rows span a broad plain. Curved headlands and recessed
  // coves vary with the seed, outside the reserved industrial area.
  for (let z = -north; z <= south; z++) {
    const cap = Math.max(0, Math.abs(z) - 19) / ((z < 0 ? north : south) - 18);
    const shift = Math.round(3 * cap * Math.cos(phase + 0.8 * z));
    for (const side of [-1, 1]) {
      const noise =
        Math.sin(phase + side * z * 0.37) +
        0.55 * Math.cos(0.91 * z + side * phase);
      let extent = Math.round(
        15.6 + 1.35 * noise + rand(2) * 0.5 - 13 * cap ** 2,
      );
      if (side === 1 && z >= -3 && z <= 0) extent = 14;
      if (side === -1 && z >= 4 && z <= 7) extent = 14;
      for (let j = 0; j <= extent; j++) {
        const x = j * side + shift;
        if (Math.abs(x) <= 18)
          tiles[index(x, z)] = Math.max(-1, original?.land(x, z) ?? -1);
      }
    }
  }
  // Each seam is three lanes deep with five parallel slots along the long
  // edge. Keep two corners open for turning conveyors.
  function seam(x, z, type) {
    centers.push([x, z, type]);
    for (let dx = -1; dx <= 1; dx++)
      for (let dz = -2; dz <= 2; dz++) {
        if (dx * dz === 2) continue;
        tiles[index(x + dx, z + dz)] = type;
      }
  }
  function district(side, az, bz, a, b) {
    const x = side * (10 + rand(3));
    const flip = rand(2);
    seam(x, flip ? bz : az, a);
    seam(x, flip ? az : bz, b);
  }
  if (layout === 5) {
    growDeposits(
      land,
      (x, z, type) => {
        tiles[index(x, z)] = type;
      },
      centers,
      rand,
    );
  } else if (original) {
    // New mining zones are wholly outside the previous [-12,12] x [-18,18] footprint.
    for (const sign of [-1, 1]) {
      seam(sign * 14, -10, 20);
      seam(sign * 14, -4, 21);
      seam(sign * 14, 10, 22);
    }
  } else {
    district(-1, -3, 3, 0, 1);
    district(1, -3, 3, 7, 22);
    const side = rand(2) ? 1 : -1;
    district(side, -17, -11, 20, 21);
    district(-side, -17, -11, 0, 1);
    district(side, 11, 17, 7, 22);
    district(-side, 11, 17, 20, 21);
  }
  return { seed, layout, land, deposits: centers };
}

// Grow each vein along a wandering frontier. A reserved core guarantees space
// for every ore type even on narrow beaches. The two starter veins face east.
function growDeposits(land, paint, centers, rand) {
  const sites = [];
  for (let z = -bounds; z <= bounds; z++)
    for (let x = -18; x <= 18; x++) {
      if (plain(x, z) || land(x, z) !== -1) continue;
      let space = 0;
      for (let i = -2; i <= 2; i++)
        for (let j = -2; j <= 2; j++)
          if (!plain(x + i, z + j) && land(x + i, z + j) === -1) space++;
      if (space >= 18) sites.push([x, z]);
    }
  const sign = rand(2) ? 1 : -1;
  const pick = (type, filter) => {
    const choices = sites.filter(
      ([x, z]) =>
        filter(x, z) &&
        centers.every(
          ([a, b]) => Math.max(Math.abs(x - a), Math.abs(z - b)) >= 6,
        ),
    );
    // Prefer separated patches, with a soft bias toward opposite shores
    // for repeated ores. Coast space is also available north and south.
    let best,
      high = -1;
    for (const [x, z] of choices) {
      const gap = Math.min(
        12,
        ...centers.map(([a, b]) => Math.hypot(a - x, b - z)),
      );
      const other = centers.find((d) => d[2] === type);
      const score =
        gap +
        rand(850) / 100 +
        (other
          ? Math.min(30, Math.hypot(other[0] - x, other[1] - z)) * 0.3
          : 0);
      if (score > high) {
        best = [x, z, type];
        high = score;
      }
    }
    centers.push(best);
  };
  pick(0, (x, z) => x <= -10 && x >= -12 && sign * z >= 2 && sign * z <= 4);
  pick(1, (x, z) => x <= -10 && x >= -12 && -sign * z >= 2 && -sign * z <= 5);
  const types = [7, 20, 21, 22, ...ores];
  while (types.length) pick(types.splice(rand(types.length), 1)[0], () => true);
  for (const [x, z, type] of centers) {
    const cells = [[x, z]],
      frontier = new Map();
    const dx = rand(3) - 1,
      dz = rand(3) - 1;
    for (let i = 0; i < 13; i++) {
      const [a, b] = cells[i];
      paint(a, b, type);
      frontier.delete(key(a, b));
      for (const [u, v] of dirs) {
        const px = a + u,
          pz = b + v;
        if (
          plain(px, pz) ||
          land(px, pz) !== -1 ||
          Math.abs(px - x) > 2 ||
          Math.abs(pz - z) > 2
        )
          continue;
        const id = key(px, pz);
        const bonus = (px - x) * dx + (pz - z) * dz;
        const entry = frontier.get(id) ?? [
          px,
          pz,
          rand(18) + bonus - 2 * Math.hypot(px - x, pz - z),
        ];
        entry[2] += 5;
        frontier.set(id, entry);
      }
      if (i < 12)
        cells.push([...frontier.values()].sort((a, b) => b[2] - a[2])[0]);
    }
  }
}
