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
  put(-1, -2, 7, 0);
  put(-1, -2, 4, 0);
  put(0, -2, 3, 0);
  run(600);
  assert(s.sold[4] >= 10 && study(), "gear");
  put(0, -2, 7, 0);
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
  build(0, 0, 7, 0);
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
