export const dirs = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
];
export const key = (x, z) => x + "," + z;
export const bounds = 18;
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
export function terrain(seed) {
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
    for (let z = -bounds; z <= bounds; z++) {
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
