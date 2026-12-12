import test from "node:test";
import assert from "node:assert/strict";
import { game, fresh, read } from "../src/game.js";
import {
  factoryRegion,
  bridges,
  capacity,
  maxStage,
  plotArea,
  transportFactor,
} from "../src/development.js";
const reload = (s) => game(read(JSON.stringify(s)));
function mature() {
  const s = fresh(42);
  Object.assign(s, { cash: 4000000, xp: 400000, level: 3 });
  return game(s);
}
test("free platforms join both coasts without moving island cells", () => {
  for (const seed of [0, 1, 42, 87654321, 999999999]) {
    const map = factoryRegion(seed);
    for (let z = -28; z <= 28; z++)
      for (let x = -18; x <= 18; x++) {
        const cell = map.island.land(x, z);
        if (cell !== -2) assert.equal(map.land(x, z), cell);
      }
    for (const sign of [-1, 1]) {
      let count = 0;
      for (let x = 20; x <= 43; x++)
        for (let z = -21; z <= 21; z++)
          if (map.land(sign * x, z) === -1) count++;
      assert.equal(count, plotArea);
      for (const [lo, hi] of bridges)
        for (let z = lo; z <= hi; z++)
          for (let x = 0; x <= 20; x++)
            assert.notEqual(map.land(sign * x, z), -2);
    }
  }
});
test("v0.6 saves migrate without charges, unlocked land and late-game spending persist", () => {
  const a = mature();
  a.build(-11, -4, 0, 1);
  delete a.s.development;
  const g = reload(a.s),
    { s } = g;
  assert.equal(s.cash, a.s.cash);
  assert.equal(s.xp, a.s.xp);
  assert.deepEqual(s.map, a.s.map);
  assert.equal(s.development.auto, false);
  assert.ok(g.build(44, 0, 1, 0));
  assert.ok(g.build(21, 0, 0, 0));
  for (const side of ["west", "east", "east", "west"])
    assert.equal(g.purchase(side), undefined);
  assert.ok(g.purchase("west"));
  for (const id of ["storage", "logistics"]) {
    for (let n = 0; n < maxStage; n++) assert.equal(g.purchase(id), undefined);
    assert.ok(g.purchase(id));
  }
  assert.equal(s.cash, a.s.cash - 3490000);
  assert.equal(s.xp, a.s.xp - 285000);
  assert.equal(capacity(s), 33);
  assert.equal(transportFactor(s), 4);
  assert.equal(g.build(91, 21, 1, 2), undefined);
  assert.equal(g.build(-91, -21, 1, 0), undefined);
  assert.ok(g.build(-92, 0, 1, 0));
  assert.deepEqual(reload(s).s, s);
  for (const patch of [
    { storage: 31 },
    { east: 1 },
    { west: -1 },
    { keepXp: -5 },
    { auto: "true" },
  ])
    assert.throws(() =>
      reload({ ...s, development: { ...s.development, ...patch } }),
    );
});
test("failed purchases are atomic, auto reinvestment only after sales and obeys each reserve", () => {
  const g = game(),
    { s } = g;
  Object.assign(s, { cash: 60000, xp: 899 });
  const before = structuredClone(s);
  for (const id of ["west", "east", "storage", "logistics", "bad"])
    assert.ok(g.purchase(id));
  assert.deepEqual(s, before);
  s.level = 3;
  g.build(-4, -2, 0, 0);
  g.build(-3, -2, 3, 0);
  s.cash = 56000;
  s.xp = 6499;
  s.development.auto = true;
  g.tick();
  assert.equal(s.cash, 56000);
  assert.equal(s.xp, 6499);
  for (let n = 0; n < 60; n++) g.tick();
  assert.equal(s.development.storage, 1);
  assert.equal(s.development.logistics, 2);
  assert.equal(s.development.west + s.development.east, 0);
  assert.equal(s.cash, 50000 + s.sold[0] * 3);
  assert.equal(s.xp, 4999 + s.sold[0]);
});
test("iron crosses a bridge and new plot boundary, resumes after reload and sells as ingots", () => {
  let g = mature();
  g.purchase("west");
  const put = (x, z, k = 1, d = 2) =>
    assert.equal(g.build(x, z, k, d), undefined);
  put(-11, -4, 0, 1);
  for (let z = -3; z <= 0; z++) put(-11, z, 1, 1);
  for (let x = -11; x >= -45; x--) put(x, 1);
  put(-46, 1, 2);
  put(-47, 1, 3);
  for (let n = 0; n < 500; n++) {
    g.tick();
    if (n === 181) g = reload(g.s);
  }
  assert.ok(g.s.sold[2] > 10);
  assert.equal(g.s.sold[2], g.s.made[2]);
  const held = Object.values(g.s.map).reduce(
    (n, m) => n + m.bag.length + Number(m.out === 0),
    0,
  );
  assert.equal(g.s.made[0], g.s.sold[2] + held);
});
test("storage and logistics apply to belts, splitters and in-flight deliveries", () => {
  const g = mature(),
    { s } = g;
  for (const [x, k] of [
    [21, 1],
    [22, 6],
    [23, 2],
    [26, 3],
  ])
    g.build(x, 0, k, 0);
  const a = s.map["21,0"],
    b = s.map["23,0"];
  b.bag = [0, 0, 0];
  b.out = 2;
  b.p = 1;
  a.out = 0;
  for (let i = 0; i < 14; i++) g.tick();
  assert.equal(b.bag.length, 3);
  g.purchase("storage");
  g.tick();
  assert.equal(b.bag.length, 4);
  g.route(0, "23,0", "26,0");
  g.tick();
  g.purchase("logistics");
  a.out = 0;
  g.tick();
  assert.equal(s.fleet[0].position, 1.1);
  assert.ok(a.p > 1.5 / 8);
  assert.deepEqual(reload(s).s, s);
});

test("maxed projects can award ongoing port honors with separate opt-in and independent thresholds", () => {
  const g = mature(),
    s = g.s,
    d = s.development;
  assert.ok(g.purchase("fund"));
  assert.ok(g.purchase("patent"));
  d.storage = maxStage;
  assert.equal(g.purchase("fund"), undefined);
  assert.ok(g.purchase("patent"));
  assert.equal(d.stars, 1);
  d.logistics = maxStage;
  d.auto = true;
  g.build(-11, -4, 0, 1);
  g.build(-11, -3, 3, 0);
  s.cash = d.keepCash + 200000;
  s.xp = d.keepXp + 10000;
  for (let i = 0; i < 35; i++) g.tick();
  assert.equal(d.stars, 1);
  d.sponsor = true;
  for (let i = 0; i < 70; i++) g.tick();
  assert.equal(d.stars, 4);
  assert.equal(s.cash, d.keepCash + 3 * s.sold[0]);
  assert.equal(s.xp, d.keepXp + s.sold[0]);
  assert.deepEqual(reload(s).s, s);
});
