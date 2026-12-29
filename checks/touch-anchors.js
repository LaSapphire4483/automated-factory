import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { fresh, game, read } from "../src/game.js";

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
  args: ["--enable-unsafe-swiftshader", "--no-sandbox"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const fixture = game(fresh());
  fixture.s.level = 1;
  for (const args of [
    [0, 0, 1, 3],
    [0, 1, 4, 3],
    [2, 1, 4, 0],
    [-2, -2, 1, 1],
    [-1, -2, 4, 0],
  ]) {
    assert.equal(fixture.build(...args), undefined);
  }
  Object.assign(fixture.s.map["0,0"], { out: 2, p: 0.625, from: 0 });
  Object.assign(fixture.s.map["-2,-2"], { out: 2, p: 0.625, from: 0 });
  fixture.s.map["2,1"].bag.push(2);
  fixture.s.map["-1,-2"].bag.push(2);
  fixture.s.cash = 1000;
  await page.addInitScript(
    (state) => localStorage.setItem("sunnybay-v1-auto", JSON.stringify(state)),
    fixture.s,
  );
  await page.goto(process.env.URL || "http://127.0.0.1:4179");
  await page.locator('[data-speed="0"]').tap();
  // The first animation frame can advance before the pause reaches the
  // browser. Record the actual paused state rather than assume zero ticks.
  await page.locator('[data-page="设置"]').tap();
  await page.locator("#save").tap();
  const before = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("sunnybay-v1-manual")),
  );
  await page.locator('[data-k="1"]').tap();
  const cash = () => page.locator("#money").innerText();
  const status = () => page.locator("#beltStatus").innerText();
  const clickCell = (x, z, h = 0) => {
    const a = 0.51,
      y = z - 0.58,
      scale = 844 / 18;
    return page.touchscreen.tap(
      195 + (Math.cos(a) * x - Math.sin(a) * y) * scale,
      422 +
        (Math.sin(a) * x + Math.cos(a) * y) * Math.sin(0.79) * scale -
        h * Math.cos(0.79) * scale,
    );
  };
  await clickCell(0, 0, 0.2);
  assert.match(await status(), /传送带/);
  await clickCell(2, 1, 0.85);
  assert.match(await status(), /接入冲压机/);
  assert.match(await status(), /2 格 · 20/);
  assert.equal(await cash(), "1,000");
  assert.equal(await page.locator(".belt-plan-dot:visible").count(), 3);
  await page.locator("#beltTurn").tap();
  assert.match(await status(), /已有设备/);
  assert.equal(await page.locator("#beltBuild").isDisabled(), true);
  assert.equal(await cash(), "1,000");
  await page.locator("#beltTurn").tap();
  assert.match(await status(), /接入冲压机/);
  await page.screenshot({ path: "/tmp/sunny-press-preview.png" });
  await page.locator("#beltBuild").tap();
  assert.equal(await cash(), "980");
  await clickCell(-2, -2, 0.2);
  assert.match(await status(), /传送带/);
  await clickCell(-1, -2, 0.85);
  assert.match(await status(), /接入冲压机/);
  assert.equal(await page.locator("#beltBuild").innerText(), "改向");
  assert.match(await status(), /0 格 · 0/);
  await page.locator("#beltBuild").tap();
  assert.equal(await cash(), "980");
  await page.locator('[data-page="设置"]').tap();
  await page.locator("#save").tap();
  const saved = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("sunnybay-v1-manual")),
  );
  assert.equal(saved.map["0,0"].d, 0);
  assert.equal(saved.map["1,0"].d, 0);
  assert.equal(saved.map["2,0"].d, 1);
  assert.equal(saved.map["-2,-2"].d, 0);
  for (const id of ["0,0", "-2,-2"]) {
    assert.equal(saved.map[id].out, 2);
    assert.equal(saved.map[id].p, before.map[id].p);
  }
  for (const id of ["0,1", "2,1", "-1,-2"]) {
    assert.deepEqual(saved.map[id], before.map[id]);
  }
  const resumed = game(read(JSON.stringify(saved)));
  for (let n = 0; n < 120; n++) resumed.tick();
  assert.equal(resumed.s.made[4], 2);
  assert.equal(resumed.s.map["2,1"].out, 4);
  assert.equal(resumed.s.map["-1,-2"].out, 4);
  assert.deepEqual(errors, []);
  console.log(
    "390×844 touchscreen: turn into existing press, block intervening press, confirm only empty tiles, free loaded-belt redirect, save/reload and actual gear production passed",
  );
} finally {
  await browser.close();
}
