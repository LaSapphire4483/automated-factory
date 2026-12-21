import test from "node:test";
import assert from "node:assert/strict";
import { beltPlan, beltPlanError } from "../src/beltPlan.js";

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
