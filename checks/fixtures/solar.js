import assertNode from "node:assert/strict";
import { game, fresh, key } from "../../src/game.js";

export function solarFactory() {
  const factory = game(fresh(24002,4));
  factory.s.cash = 15000;
  factory.s.level = 2;
  const put = (x, z, k, d) =>
    assertNode.equal(factory.build(x, z, k, d), undefined, key(x, z));
  // Straight belt runs include the first tile and stop before the destination.
  function belt(x, z, endX, endZ) {
    const dx = Math.sign(endX - x),
      dz = Math.sign(endZ - z);
    assertNode.equal(Math.abs(dx) + Math.abs(dz), 1);
    for (; x !== endX || z !== endZ; x += dx, z += dz)
      put(x, z, 1, dx > 0 ? 0 : dz > 0 ? 1 : dx < 0 ? 2 : 3);
  }
  // Westbound lines for panel frames and battery-grade aluminium.
  for (const z of [-15, -16]) {
    put(10, z, 0, 2);
    put(9, z, 2, 2);
    belt(8, z, z === -15 ? 6 : 5, z);
  }
  put(6, -15, 4, 1);
  belt(6, -14, 6, -3);
  belt(5, -16, 5, -11);
  // Silver wire and glass meet in a photovoltaic cell bench.
  put(10, -3, 0, 2);
  put(9, -3, 2, 2);
  put(8, -3, 4, 2);
  put(7, -3, 7, 2);
  put(10, 3, 0, 2);
  put(9, 3, 2, 2);
  put(8, 3, 1, 2);
  belt(7, 3, 7, -3);
  put(6, -3, 5, 1);
  // Route lithium salt around the copper district to the second aluminium line.
  put(-10, 11, 0, 2);
  put(-11, 11, 2, 2);
  put(-12, 11, 1, 2);
  belt(-13, 11, -13, -11);
  belt(-13, -11, 5, -11);
  put(5, -11, 7, 1);
  put(5, -10, 5, 1);
  belt(5, -9, 5, -3);
  // Two coil lines make batteries and circuit boards for a controller.
  for (const z of [3, 4]) {
    put(-11, z, 0, 0);
    put(-10, z, 2, 0);
    put(-9, z, 4, 0);
    belt(-8, z, 0, z);
  }
  put(0, 3, 7, 0);
  put(1, 3, 1, 1);
  put(1, 4, 1, 1);
  put(0, 4, 1, 1);
  put(10, 11, 0, 2);
  put(9, 11, 2, 2);
  belt(8, 11, 0, 11);
  belt(0, 11, 0, 5);
  put(0, 5, 7, 0);
  put(1, 5, 5, 0);
  belt(2, 5, 2, -3);
  belt(2, -3, 5, -3);
  // Combine cabinets with panels, then ship the plants.
  put(5, -3, 5, 1);
  put(6, -2, 1, 2);
  put(5, -2, 5, 1);
  put(5, -1, 3, 1);
  return factory;
}
