import { test } from "node:test";
import assertNode from "node:assert/strict";
import { game, read } from "../src/game.js";
test("From two mines to motors: block, sell, research, restore and conserve both metals", () => {
  const assert = (b, t) => {
      if (!b) throw Error(t);
    },
    run = (n) => {
      while (n--) tick();
    };

  let { s, build, study, tick } = game();
  assert(
    build(0, 0, 0, 0) &&
      build(13, 0, 1, 0) &&
      build(1, 1, 5, 0) &&
      s.cash === 1000,
    "placement",
  );
  const put = (...args) => assert(!build(...args), "build " + args);
  put(-4, -2, 0, 0);
  put(-3, -2, 1, 0);
  put(-2, -2, 2, 0);
  run(200);
  assert(s.made[2] === 1 && s.made[0] === 6, "backpressure");
  put(-1, -2, 3, 0);
  run(300);
  assert(s.cash === 660 + s.sold[2] * 10 && s.xp === 3 * s.sold[2], "sale");
  assert(study() && !study(), "tech");
  put(-1, -2, 8, 0);
  put(-1, -2, 4, 0);
  put(0, -2, 3, 0);
  run(600);
  assert(s.sold[4] >= 10 && study(), "gear");
  put(0, -2, 8, 0);
  put(-4, 2, 0, 0);
  put(-3, 2, 1, 0);
  put(-2, 2, 2, 0);
  put(-1, 2, 4, 0);
  for (let z of [2, 1, 0, -1]) put(0, z, 1, 3);
  put(0, -2, 5, 0);
  put(1, -2, 3, 0);
  run(350);
  const saved = JSON.stringify(s);
  run(500);
  const expected = JSON.stringify(s);
  ({ s, build, study, tick } = game(read(saved)));
  run(500);
  assert(JSON.stringify(s) === expected, "restore");
  assert(s.sold[6] > 0 && s.made[6] === s.sold[6], "motor");
  for (let i of [0, 1]) {
    let total = s.sold[i] + s.sold[i + 2] + 2 * (s.sold[i + 4] + s.sold[6]);
    for (let m of Object.values(s.map))
      for (let g of [...m.bag, m.out])
        if (g !== null && (g === 6 || g % 2 === i)) total += g >= 4 ? 2 : 1;
    assert(total === s.made[i], "conservation " + i);
  }
  assert(study(), "speed");
});
test("splitter alternates between available outputs", () => {
  const { s, build, tick } = game();
  const put = (...args) => assertNode.equal(build(...args), undefined);
  s.level = 1;
  put(-4, -2, 0, 0);
  put(-3, -2, 6, 0);
  put(-2, -2, 3, 0);
  put(-3, -1, 3, 0);
  for (let i = 0; i < 260; i++) tick();
  assertNode.ok(s.map["-2,-2"].n === 5 && s.map["-3,-1"].n === 5, "split");
});
test("reject bad saves and refund buildings", () => {
  const { s, build } = game();
  build(0, 0, 2, 0);
  const before = JSON.stringify(s);
  assertNode.ok(build(0, 0, 3, 0));
  assertNode.equal(JSON.stringify(s), before);
  assertNode.throws(() => read(before.replace('"d":0', '"d":8')));
  assertNode.throws(() => read("{"));
  build(0, 0, 8, 0);
  assertNode.deepEqual(s, game().s);
});
test("research requires sales, and max-level production is faster", () => {
  const { s, build, tick, study } = game();
  s.xp = 200;
  assertNode.equal(study(), false);
  s.sold[3] = 1;
  assertNode.equal(study(), true);
  assertNode.equal(study(), false);
  s.sold[5] = 5;
  assertNode.equal(study(), true);
  assertNode.equal(study(), false);
  s.sold[6] = 1;
  assertNode.equal(study(), true);
  assertNode.equal(study(), false);
  build(-4, -2, 0, 0);
  build(-3, -2, 3, 0);
  for (let t = 0; t < 100; t++) tick();
  assertNode.equal(s.sold[0], 5);
});
test("incompatible input stays on belt until redirected, no instant multi-tile transfer", () => {
  const { s, build, tick } = game();
  s.level = 1;
  build(-4, -2, 0, 0);
  build(-3, -2, 1, 1);
  build(-3, -1, 1, 1);
  build(-3, 0, 4, 0);
  build(-2, -1, 3, 0);
  for (let t = 0; t < 25; t++) tick();
  assertNode.equal(s.map["-3,-2"].out, 0);
  assertNode.equal(s.map["-3,-1"].out, null);
  for (let t = 0; t < 20; t++) tick();
  assertNode.equal(s.map["-3,-1"].out, 0);
  assertNode.deepEqual(s.map["-3,0"].bag, []);
  s.map["-3,-1"].d = 0;
  tick();
  assertNode.equal(s.sold[0], 1);
});

import { readFileSync } from "node:fs";
import { land, key, bounds, dirs, value } from "../src/game.js";
test("expand both coasts without isolating any buildable tile", () => {
  const reachable = new Set([key(0, 0)]);
  for (const id of reachable) {
    const [x, z] = id.split(",").map(Number);
    for (const [dx, dz] of dirs)
      if (land(x + dx, z + dz) !== -2) reachable.add(key(x + dx, z + dz));
  }
  assertNode.equal(reachable.size, 460);
  for (let x = -bounds; x <= bounds; x++)
    for (let z = -bounds; z <= bounds; z++) {
      assertNode.equal(reachable.has(key(x, z)), land(x, z) !== -2);
    }
});
test("continue an active copper line from a v0.1 save", () => {
  const raw = readFileSync(
    new URL("./fixtures/v01.json", import.meta.url),
    "utf8",
  );
  const { s, tick } = game(read(raw));
  const original = JSON.parse(raw);
  assertNode.deepEqual(s.map, original.map);
  assertNode.deepEqual(s.sold, [...original.sold, ...Array(13).fill(0)]);
  for (let i = 0; i < 100; i++) tick();
  assertNode.equal(s.sold[3], original.sold[3] + 4);
});
test("four miners feed a continuous aerial camera drone line across the north peninsula", () => {
  const { s, tick, build } = game();
  s.level = 2;
  s.cash = 10000;
  const put = (x, z, k, d) => assertNode.equal(build(x, z, k, d), undefined);
  put(-4, -11, 0, 0);
  put(-3, -11, 2, 0);
  put(-2, -11, 4, 0);
  put(-1, -11, 1, 0);
  put(0, -14, 0, 1);
  put(0, -13, 2, 1);
  put(0, -12, 1, 1);
  put(0, -11, 5, 1);
  put(4, -11, 0, 1);
  put(4, -10, 2, 2);
  put(3, -10, 1, 2);
  put(2, -10, 4, 2);
  put(1, -14, 0, 1);
  put(1, -13, 2, 1);
  put(1, -12, 1, 1);
  put(1, -11, 4, 1);
  put(1, -10, 5, 2);
  put(0, -10, 5, 1);
  put(0, -9, 3, 1);
  const cash = s.cash;
  for (let i = 0; i < 1200; i++) {
    tick();
    if (i % 43 === 0) assertNode.deepEqual(read(JSON.stringify(s)), s);
  }
  assertNode.ok(s.sold[11] >= 18);
  assertNode.equal(s.cash, cash + s.sold[11] * value[11]);
  assertNode.equal(
    s.made[10],
    s.sold[11] + s.map["0,-10"].bag.filter((i) => i === 10).length,
  );
});
test("glass and lens sales unlock research and mixed input cannot change an active recipe", () => {
  const { s, build, tick, study } = game();
  build(4, 11, 0, 0);
  build(5, 11, 2, 0);
  build(6, 11, 3, 0);
  for (let i = 0; i < 230; i++) tick();
  assertNode.ok(s.sold[8] >= 7);
  assertNode.ok(study());
  build(6, 11, 8, 0);
  build(6, 11, 4, 2);
  // Give the press just enough glass to start work, then deliver earlier-priority iron.
  const press = s.map["6,11"];
  press.bag.push(8, 8);
  tick();
  press.bag.push(2, 2);
  for (let i = 0; i < 29; i++) tick();
  assertNode.equal(press.out, 9);
  assertNode.equal(press.bag.filter((i) => i === 2).length, 2);
  press.d = 1;
  assertNode.equal(build(6, 12, 3, 0), undefined);
  for (let i = 0; i < 550; i++) tick();
  assertNode.ok(s.sold[9] >= 9);
  assertNode.ok(study());
});

import { terrain } from "../src/terrain.js";
import { fresh, accepts, recipe } from "../src/game.js";
test("reproducible connected islands with two viable starter lines and each ore on both coasts", () => {
  const layouts = new Set();
  for (let i = 1; i <= 128; i++) {
    const seed = i * 6347231;
    const a = terrain(seed),
      b = terrain(seed);
    const reachable = new Set(["0,0"]);
    for (const id of reachable) {
      const [x, z] = id.split(",").map(Number);
      for (const [dx, dz] of dirs)
        if (a.land(x + dx, z + dz) !== -2) reachable.add(key(x + dx, z + dz));
    }
    const cells = [];
    for (let x = -bounds; x <= bounds; x++)
      for (let z = -bounds; z <= bounds; z++) {
        const r = a.land(x, z);
        assertNode.equal(r, b.land(x, z));
        assertNode.equal(reachable.has(key(x, z)), r !== -2);
        cells.push(r);
      }
    layouts.add(cells.join(","));
    for (const side of [1, -1])
      assertNode.deepEqual(
        new Set(a.deposits.filter(([, z]) => side * z >= 9).map((c) => c[2])),
        new Set([0, 1, 7]),
      );
    for (const [x, z, type] of a.deposits.slice(0, 2)) {
      const { s, build, tick } = game(fresh(seed));
      for (const [j, k] of [0, 1, 2, 1, 3].entries())
        assertNode.equal(build(x + j, z, k, 0), undefined);
      for (let t = 0; t < 150; t++) tick();
      assertNode.ok(s.sold[type + 2] > 0);
      assertNode.deepEqual(read(JSON.stringify(s)), s);
    }
  }
  assertNode.equal(layouts.size, 128);
  assertNode.throws(() => read(JSON.stringify(fresh(-1))));
});
test("all eight new products consume the listed ingredients, ship and award cash", () => {
  const inputs = [
    [2, 3],
    [8, 5],
    [5, 5],
    [12, 4],
    [13, 14],
    [15, 6],
    [17, 16],
    [16, 10],
  ];
  for (const [index, pair] of inputs.entries()) {
    const { s, build, tick } = game();
    s.level = 2;
    build(0, 0, index < 4 ? 7 : 5, 0);
    build(1, 0, 3, 0);
    const m = s.map["0,0"],
      cash = s.cash;
    m.target = 12 + index;
    assertNode.equal(accepts(m, 0), false);
    for (const i of pair) {
      assertNode.ok(accepts(m, i));
      m.bag.push(i);
    }
    assertNode.equal(recipe(m)[2], m.target);
    tick();
    assertNode.deepEqual(read(JSON.stringify(s)), s);
    for (let i = 0; i < 80; i++) tick();
    assertNode.deepEqual(m.bag, []);
    assertNode.equal(s.sold[m.target], 1);
    assertNode.equal(s.cash, cash + value[m.target]);
    assertNode.ok(s.xp > 0);
  }
});

test("a legacy drone save upgrades to the classic island, new parts qualify for research", () => {
  const legacy = fresh();
  delete legacy.seed;
  legacy.sold.length = legacy.made.length = 12;
  legacy.sold[11] = legacy.made[11] = 10;
  const upgraded = read(JSON.stringify(legacy));
  assertNode.equal(upgraded.seed, 0);
  assertNode.equal(upgraded.sold[11], 10);
  assertNode.equal(upgraded.sold[19], 0);
  const g = game(upgraded);
  g.s.level = 1;
  g.s.xp = 60;
  g.s.sold[12] = 5;
  assertNode.ok(g.study());
});
test("two precision benches and two assembly plants deliver a self-driving truck without losing cargo", () => {
  const { s, build, tick } = game();
  s.level = 2;
  s.cash = 5000;
  const stages = [
    [7, 12, [2, 3]],
    [7, 15, [4]],
    [5, 17, [6]],
    [5, 18, [16]],
  ];
  stages.forEach(([k, target, bag], j) => {
    build(j, 0, k, 0);
    Object.assign(s.map[key(j, 0)], { target, bag });
  });
  build(4, 0, 3, 0);
  const balance = s.cash;
  for (let t = 0; t < 190; t++) tick();
  assertNode.equal(s.cash, balance + 1250);
  assertNode.equal(s.sold[18], 1);
  for (const m of Object.values(s.map)) {
    assertNode.equal(m.out, null);
    assertNode.deepEqual(m.bag, []);
  }
});
