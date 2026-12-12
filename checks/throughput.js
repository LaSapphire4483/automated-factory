import { game, fresh } from "../src/game.js";
import { performance } from "node:perf_hooks";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";

const g = game(fresh(42)),
  { s } = g;
Object.assign(s, { cash: 5000000, level: 3, xp: 500000 });
for (const side of ["west", "east", "west", "east"]) g.purchase(side);
// Long saturated runs deliberately exercise blocked delivery, merges and
// empty input checks. Every fourth row feeds smelters with no outlet.
for (let z = -20; z <= 20; z++)
  for (const side of [-1, 1])
    for (let n = 20; n <= 90; n++) {
      const x = n * side;
      const k = z % 4 === 0 ? 2 : n % 7 === 0 ? 6 : 1;
      assert.equal(g.build(x, z, k, side === 1 ? 0 : 2), undefined);
      const m = s.map[x + "," + z];
      if (k !== 2) {
        m.out = 0;
        m.p = 1;
      }
    }
const runs = [];
for (let round = 0; round < 6; round++) {
  const now = performance.now();
  for (let i = 0; i < 100; i++) g.tick();
  runs.push((performance.now() - now) / 100);
}
console.log(
  Object.keys(s.map).length,
  "facilities, median ms/tick",
  runs.sort((a, b) => a - b)[3].toFixed(3),
);
console.log(
  "final state",
  createHash("sha256").update(JSON.stringify(s)).digest("hex"),
);
