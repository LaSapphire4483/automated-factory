import { test } from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { machine, cargo } from "../src/models.js";
import { landscape } from "../src/landscape.js";
import { terrain } from "../src/terrain.js";
import { goods, names } from "../src/game.js";

test("all buildings and cargo have finite geometry and independent animation transforms", () => {
  for (const [i] of names.entries()) {
    const a = machine(i),
      b = machine(i);
    assert.notEqual(a.rotor, b.rotor);
    a.rotor.rotation.y = 1;
    assert.equal(b.rotor.rotation.y, 0);
    if (i === 1) {
      a.g.getObjectByName("rail1").visible = false;
      assert.equal(b.g.getObjectByName("rail1").visible, true);
      assert.ok(b.g.getObjectByName("link-1"));
    }
    const bounds = new T.Box3().setFromObject(a.g);
    assert.ok(bounds.max.y > 0.1 && bounds.max.y < 1.8);
    assert.ok(bounds.min.x >= -0.51 && bounds.max.x <= 0.51);
  }
  for (const [i] of goods.entries()) {
    const box = new T.Box3().setFromObject(cargo(i));
    assert.ok(!box.isEmpty());
    assert.ok([...box.min, ...box.max].every(Number.isFinite));
  }
});
test("coast smoothing keeps buildable ground level on classic and seeded islands", () => {
  for (const seed of [0, 42]) {
    const region = terrain(seed),
      scene = new T.Scene();
    const coast = landscape(scene, region.land, new Map());
    const ground = scene.children[0].geometry.attributes.position;
    let submerged = false;
    for (let i = 0; i < ground.count; i++) {
      const x = ground.getX(i),
        z = ground.getZ(i);
      const y = ground.getY(i);
      if (region.land(Math.round(x), Math.round(z)) !== -2)
        assert.ok(Math.abs(y) < 0.00001);
      if (y < -0.54) submerged = true;
    }
    assert.ok(submerged);
    coast.dispose();
  }
});
