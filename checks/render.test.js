import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { instances, production } from "../src/production.js";
import { machine, cargo } from "../src/models.js";
import { game, fresh, goods, names, read } from "../src/game.js";

test("batch expansion preserves transforms, frees superseded buffers and reuses remaining space", () => {
  const scene = new T.Scene(),
    batch = instances(scene, 1),
    source = new T.Mesh(new T.BoxGeometry(), new T.MeshBasicMaterial()),
    matrix = new T.Matrix4();
  let released = 0;
  batch.begin();
  for (let n = 0; n < 19; n++) {
    batch.add(source, matrix.makeTranslation(n, 0, 0));
    if (n === 0 || n === 8)
      scene.children[0].addEventListener("dispose", () => released++);
  }
  batch.finish();
  assert.equal(released, 2);
  assert.equal(scene.children.length, 1);
  const mesh = scene.children[0];
  for (let n = 0; n < 19; n++) {
    mesh.getMatrixAt(n, matrix);
    assert.equal(matrix.elements[12], n);
  }
  batch.begin();
  batch.finish();
  assert.equal(mesh.visible, false);
  batch.begin();
  batch.add(source, matrix);
  batch.finish();
  assert.equal(scene.children[0], mesh);
  assert.equal(mesh.count, 1);
  batch.clear();
  assert.equal(scene.children.length, 0);
});
test("off-screen machinery stays simulated and becomes visible again after moving the camera", () => {
  const g = game(fresh(42)),
    s = g.s;
  const scene = new T.Scene(),
    cam = new T.OrthographicCamera(-4, 4, 4, -4, 0.1, 100);
  const renderer = production(
    scene,
    names.map((_, k) => machine(k).g),
    goods.map((_, i) => cargo(i)),
    new T.SpriteMaterial(),
  );
  const visible = () =>
    scene.children.some(
      (o) => o.isInstancedMesh && o.visible && o.layers.isEnabled(0),
    );
  g.build(30, 0, 1, 0);
  g.build(31, 0, 3, 0);
  s.map["30,0"].out = 1;
  renderer.sync(s.map);
  cam.position.set(0, 6, 6);
  cam.lookAt(0, 0, 0);
  cam.updateMatrixWorld();
  renderer.project(cam, s.map, 50);
  renderer.animate(s, 1, 0);
  assert.equal(visible(), false);
  for (let n = 0; n < 9; n++) g.tick();
  assert.equal(s.sold[1], 1);
  cam.position.x = 30;
  cam.updateMatrixWorld();
  renderer.project(cam, s.map, 50);
  assert.equal(visible(), true);
  renderer.sync({});
  assert.equal(visible(), false);
});
test("neighbor index follows demolition, replacement, expansion and reload", () => {
  const g = game(fresh(42)),
    s = g.s;
  s.cash = 20000;
  s.xp = 1000;
  g.build(-42, 0, 1, 2);
  g.build(-43, 0, 3, 0);
  g.tick();
  g.build(-43, 0, names.length, 0);
  s.map["-42,0"].out = 1;
  for (let i = 0; i < 10; i++) g.tick();
  assert.equal(s.sold[1], 0);
  g.build(-43, 0, 1, 2);
  g.purchase("west");
  g.build(-44, 0, 3, 0);
  g.tick();
  const loaded = game(read(JSON.stringify(s)));
  for (let i = 0; i < 10; i++) {
    g.tick();
    loaded.tick();
  }
  assert.equal(s.sold[1], 1);
  assert.deepEqual(loaded.s, s);
});
