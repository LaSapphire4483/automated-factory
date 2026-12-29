import test from "node:test";
import assert from "node:assert/strict";
import { beltPlan, beltPlanError, beltPlanDetails } from "../src/beltPlan.js";

test("touch belt previews an L in either orientation with connected directions", () => {
  assert.deepEqual(
    beltPlan([
      [0, 0],
      [2, 1],
    ]),
    [
      { x: 0, z: 0, d: 0 },
      { x: 1, z: 0, d: 0 },
      { x: 2, z: 0, d: 1 },
      { x: 2, z: 1, d: 1 },
    ],
  );
  assert.deepEqual(
    beltPlan(
      [
        [0, 0],
        [2, 1],
      ],
      true,
    ),
    [
      { x: 0, z: 0, d: 1 },
      { x: 0, z: 1, d: 0 },
      { x: 1, z: 1, d: 0 },
      { x: 2, z: 1, d: 0 },
    ],
  );
});
test("waypoints can create multiple bends without duplicating joints", () => {
  assert.deepEqual(
    beltPlan([
      [0, 0],
      [2, 0],
      [2, -1],
      [1, -1],
    ]).map((c) => c.d),
    [0, 0, 3, 2, 2],
  );
});
test("blocked previews return an error without changing map or funds", () => {
  const state = { map: { "1,0": { k: 0 } }, cash: 20 };
  const snapshot = structuredClone(state);
  const path = beltPlan([
    [0, 0],
    [2, 0],
  ]);
  assert.match(
    beltPlanError(path, state, () => -1, 10),
    /已有设备/,
  );
  assert.match(
    beltPlanError(path, { map: {}, cash: 20 }, () => -1, 10),
    /资金/,
  );
  assert.match(
    beltPlanError(path, { map: {}, cash: 50 }, (x) => (x === 1 ? -2 : -1), 10),
    /水域/,
  );
  assert.match(
    beltPlanError(
      beltPlan([
        [0, 0],
        [1, 0],
        [0, 0],
      ]),
      { map: {}, cash: 50 },
      () => -1,
      10,
    ),
    /绕回/,
  );
  assert.equal(
    beltPlan([
      [0, 0],
      [80, 0],
    ]),
    null,
  );
  assert.deepEqual(state, snapshot);
});

test("every side of an existing press is a valid endpoint, without charging for it", () => {
  const press = { k: 4, d: 0, bag: [2], out: null };
  const state = { cash: 20, map: { "0,0": press } };
  for (const [x, z, d] of [
    [-2, 0, 0],
    [0, -2, 1],
    [2, 0, 2],
    [0, 2, 3],
  ]) {
    const route = beltPlan([
      [x, z],
      [0, 0],
    ]);
    const plan = beltPlanDetails(route, state, () => -1, 10);
    assert.equal(plan.error, "");
    assert.equal(plan.target, press);
    assert.equal(plan.tiles.length, 2);
    assert.equal(plan.tiles.at(-1).d, d);
  }
  assert.deepEqual(press, { k: 4, d: 0, bag: [2], out: null });
  assert.equal(state.cash, 20);
});

test("redirect an adjacent existing loaded belt for free without replacing it", () => {
  const state = {
    cash: 0,
    map: {
      "0,0": { k: 1, d: 1, out: 2, p: 0.625 },
      "1,0": { k: 4, d: 0, bag: [2] },
    },
  };
  const before = structuredClone(state);
  const plan = beltPlanDetails(
    beltPlan([
      [0, 0],
      [1, 0],
    ]),
    state,
    () => -1,
    10,
  );
  assert.equal(plan.error, "");
  assert.deepEqual(plan.tiles, []);
  assert.equal(plan.redirect.machine, state.map["0,0"]);
  assert.equal(plan.redirect.d, 0);
  assert.deepEqual(state, before);
  const same = beltPlanDetails(
    beltPlan([
      [0, 0],
      [0, 1],
    ]),
    state,
    () => -1,
    10,
  );
  assert.match(same.error, /资金不足/);
});

test("an elbow can terminate at a machine but cannot pass through one", () => {
  const state = {
    cash: 30,
    map: {
      "0,1": { k: 4, d: 0 },
      "2,1": { k: 4, d: 0 },
    },
  };
  const points = [
    [0, 0],
    [2, 1],
  ];
  const horizontal = beltPlanDetails(beltPlan(points), state, () => -1, 10);
  assert.equal(horizontal.error, "");
  assert.deepEqual(
    horizontal.tiles.map((c) => [c.x, c.z, c.d]),
    [
      [0, 0, 0],
      [1, 0, 0],
      [2, 0, 1],
    ],
  );
  assert.match(
    beltPlanDetails(beltPlan(points, true), state, () => -1, 10).error,
    /已有设备/,
  );
  assert.match(
    beltPlanDetails(
      beltPlan([
        [0, 0],
        [2, 1],
        [2, 2],
      ]),
      state,
      () => -1,
      10,
    ).error,
    /已有设备/,
  );
});

test("starting from a machine preserves its orientation, and a miner cannot receive", () => {
  const state = {
    cash: 20,
    map: {
      "0,0": { k: 2, d: 0 },
      "2,0": { k: 4, d: 1 },
      "0,2": { k: 0, d: 1 },
    },
  };
  const plan = beltPlanDetails(
    beltPlan([
      [0, 0],
      [2, 0],
    ]),
    state,
    () => -1,
    10,
  );
  assert.equal(plan.error, "");
  assert.equal(plan.source, state.map["0,0"]);
  assert.equal(plan.tiles.length, 1);
  assert.match(
    beltPlanDetails(
      beltPlan([
        [0, 0],
        [0, 1],
      ]),
      state,
      () => -1,
      10,
    ).error,
    /出货方向/,
  );
  assert.match(
    beltPlanDetails(
      beltPlan([
        [1, 2],
        [0, 2],
      ]),
      state,
      () => -1,
      10,
    ).error,
    /不能作为接货终点/,
  );
});
