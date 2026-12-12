import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { game } from "../src/game.js";
const g = game();
g.s.cash = 4000;
g.s.level = 2;
for (const z of [-2, 2]) {
  for (const [x, k] of [
    [-4, 0],
    [2, 2],
    [3, 1],
    [4, 4],
    [5, 3],
  ])
    assert.equal(g.build(x, z, k, 0), undefined);
}
g.build(0, 0, 5, 0);
g.s.map["0,0"].bag = [10, 16];
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
  args: ["--enable-unsafe-swiftshader", "--no-sandbox"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1366, height: 768 },
  });
  const errors = [];
  page.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e);
  });
  await page.addInitScript((save) => {
    if (!localStorage.getItem("sunnybay-v1-auto"))
      localStorage.setItem("sunnybay-v1-auto", save);
  }, JSON.stringify(g.s));
  await page.goto(process.env.URL || "http://localhost:3000");
  const click = (id) => page.locator(id).click({ timeout: 18000 });
  const panel = () => click('[data-page="运输"]');
  const shot = (name) => page.screenshot({ path: "/tmp/" + name + ".png" });
  const state = () =>
    page.evaluate(() => JSON.parse(localStorage.getItem("sunnybay-v1-auto")));
  const point = async (x, z) => {
    const angle = 0.51,
      unit = 768 / 13;
    await page.mouse.click(
      683 + unit * (Math.cos(angle) * x - Math.sin(angle) * (z - 0.58)),
      384 +
        unit *
          (Math.sin(0.79) *
            (Math.sin(angle) * x + Math.cos(angle) * (z - 0.58)) -
            0.32),
    );
  };
  const dispatch = async (i, z) => {
    await click('[data-send="' + i + '"]');
    await point(-4, z);
    await point(2, z);
    const u = (await state()).fleet[i];
    assert.equal(u.from, "-4," + z);
    assert.equal(u.to, "2," + z);
  };
  await panel();
  await click('[data-reserve="19"]');
  await dispatch(0, -2);
  await click('[data-speed="4"]');
  await page.waitForTimeout(2200);
  await panel();
  await shot("fleet");
  await dispatch(1, 2);
  await page.mouse.move(850, 100);
  await page.waitForFunction(
    () => +document.querySelector("#points").textContent >= 12,
    null,
    { timeout: 35000 },
  );
  await click('[data-speed="1"]');
  await page.waitForTimeout(2400);
  await shot("air");
  await page.waitForTimeout(1400);
  await shot("air2");
  await page.waitForTimeout(680);
  await shot("air3");
  await page.reload();
  await page.waitForSelector(".tool");
  const save = await state();
  assert.ok(save.fleet.every((u) => u.delivered > 0));
  assert.equal(save.made[19], 1);
  assert.equal(save.sold[19], 0);
  console.log("Factory after reload", save.fleet, save.sold.slice(0, 6));
  await panel();
  await shot("routes");
  await click("#showRoutes");
  await click('[data-recall="0"]');
  assert.equal(await page.isChecked("#showRoutes"), false);
  await page.locator('[data-send="0"]').waitFor();
  await page.setViewportSize({ width: 390, height: 800 });
  await shot("mobile-routes");
  await click("#close");
  await panel();
  await click('[data-send="0"]');
  await click("#cancel");
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
