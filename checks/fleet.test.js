import { test } from "node:test";
import assert from "node:assert/strict";
import { game, read, fresh } from "../src/game.js";
import { recall, travelTime } from "../src/fleet.js";
const run = (g, n) => {
  while (n--) g.tick();
};
test("reserved robots and drones leave assembly once, without a sale, including a blocked output", () => {
  for (const kind of [11, 19]) {
    const g = game();
    g.s.level = 2;
    g.build(0, 0, 5, 0);
    g.build(1, 0, 3, 0);
    const m = g.s.map["0,0"];
    m.bag = kind === 11 ? [10, 6] : [16, 10];
    g.reserve(kind);
    run(g, 70);
    assert.equal(g.s.made[kind], 1);
    assert.equal(g.s.sold[kind], 0);
    assert.equal(g.s.xp, 0);
    assert.equal(g.s.fleet[1].kind, kind);
    assert.deepEqual(g.s.reserve, []);
    m.bag = kind === 11 ? [10, 6] : [16, 10];
    run(g, 70);
    assert.equal(g.s.sold[kind], 1);
    g.build(1, 0, 8, 0);
    m.bag = kind === 11 ? [10, 6] : [16, 10];
    run(g, 70);
    assert.equal(m.out, kind);
    g.reserve(kind);
    assert.equal(m.out, null);
    assert.equal(g.s.fleet.length, 3);
    assert.deepEqual(read(JSON.stringify(g.s)), g.s);
  }
});
test("robot shuttles ore to a distant smelter across reload with no lost cargo", () => {
  const g = game();
  g.build(-4, -2, 0, 0);
  g.build(6, -2, 2, 0);
  g.build(7, -2, 3, 0);
  assert.ok(g.route(0, "7,-2", "6,-2"));
  assert.ok(g.route(0, "-4,-2", "-4,-2"));
  assert.equal(g.route(0, "-4,-2", "6,-2"), undefined);
  assert.ok(g.route(0, "-4,-2", "7,-2"));
  run(g, 32);
  assert.equal(g.s.fleet[0].cargo, 0);
  assert.equal(g.s.sold[2], 0);
  const clone = game(read(JSON.stringify(g.s)));
  run(g, 500);
  run(clone, 500);
  assert.deepEqual(clone.s, g.s);
  const { map, made, sold, fleet } = g.s;
  assert.ok(sold[2] > 8);
  assert.equal(
    made[0],
    sold[2] +
      map["6,-2"].bag.length +
      Number(map["-4,-2"].out === 0) +
      Number(fleet[0].cargo === 0),
  );
  assert.equal(fleet[0].delivered, sold[2] + map["6,-2"].bag.length);
});
test("full destinations, demolition and recall keep in-flight items until accepted", () => {
  const g = game();
  g.build(-4, -2, 0, 0);
  g.build(0, 0, 1, 0);
  g.build(2, 0, 3, 0);
  g.route(0, "-4,-2", "0,0");
  run(g, 26);
  g.s.map["0,0"].out = 1;
  run(g, 65);
  const unit = g.s.fleet[0];
  assert.equal(unit.cargo, 0);
  assert.equal(unit.position, travelTime(unit, g.s.map));
  g.build(0, 0, 8, 0);
  assert.equal(unit.from, null);
  assert.equal(unit.cargo, 0);
  g.route(0, "-4,-2", "2,0");
  run(g, 2);
  recall(unit);
  assert.equal(unit.cargo, 0);
  assert.deepEqual(read(JSON.stringify(g.s)), g.s);
  g.route(0, "-4,-2", "2,0");
  const cash = g.s.cash;
  run(g, travelTime(unit, g.s.map));
  assert.equal(g.s.cash, cash + 3);
  assert.equal(g.s.sold[0], 1);
  assert.equal(unit.cargo, null);
});
test("v0.4 factory keeps layout and gains a single carrier, reject invalid routes", () => {
  const g = game(fresh(24002, 4));
  g.build(-11, -3, 0, 0);
  delete g.s.fleet;
  delete g.s.reserve;
  const save = read(JSON.stringify(g.s));
  assert.equal(save.fleet.length, 1);
  assert.equal(save.layout, 4);
  assert.equal(game(save).region.land(-11, -3), 0);
  save.fleet[0].from = "-11,-3";
  save.fleet[0].to = "1,1";
  assert.throws(() => read(JSON.stringify(save)));
});
test("air and ground pickups share one output without duplicating a sale", () => {
  const g = game();
  g.s.cash = 1800;
  g.s.level = 2;
  g.build(0, 0, 5, 0);
  g.s.map["0,0"].bag = [10, 6];
  g.reserve(11);
  run(g, 50);
  g.build(-4, -2, 0, 0);
  g.build(-3, -2, 3, 0);
  g.build(6, -2, 3, 0);
  assert.equal(g.route(1, "-4,-2", "6,-2"), undefined);
  run(g, 500);
  const u = g.s.fleet[1];
  assert.ok(u.delivered > 0);
  assert.equal(g.s.map["6,-2"].n, u.delivered);
  assert.ok(g.s.map["-3,-2"].n > 0);
  assert.equal(g.s.sold[0] + Number(u.cargo === 0), g.s.made[0]);
  assert.equal(g.s.xp, g.s.sold[0]);
  assert.deepEqual(read(JSON.stringify(g.s)), g.s);
});
