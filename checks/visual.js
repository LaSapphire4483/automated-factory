import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { game, fresh } from "../src/game.js";

const g = game(fresh(42));
g.s.level = 3;
g.s.cash = 8000;
const put = (x, z, k, d = 0) => assert.equal(g.build(x, z, k, d), undefined);
for (const z of [-2, 2]) {
  for (const [j, k] of [0, 1, 2, 1, 4, 1].entries()) put(-11 + j, z, k);
  put(-5, z, 1, z > 0 ? 3 : 1);
  put(-5, z / 2, 1, z > 0 ? 3 : 1);
}
put(-5, 0, 5);
put(-4, 0, 1);
put(-3, 0, 3);
for (let t = 0; t < 640; t++) g.tick();
assert.ok(g.s.sold[6] > 0);
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
  args: ["--enable-unsafe-swiftshader", "--no-sandbox"],
});
const prefix = process.env.SHOTS || "after";
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
  });
  const errors = [];
  page.on("pageerror", (e) => {
    errors.push(e.message);
    console.log(e.message);
  });
  page.on("console", (m) => {
    if (m.type() === "error") {
      console.log(m.text().slice(-1500));
      errors.push(m.text().slice(0, 120));
    }
  });
  await page.addInitScript(
    (save) => localStorage.setItem("sunnybay-v1-auto", save),
    JSON.stringify(g.s),
  );
  const start = Date.now();
  await page.goto(process.env.URL || "http://localhost:4173/SunnyBay.html");
  await page.waitForSelector(".tool", { timeout: 50000 });
  const click = (id) => page.locator(id).click();
  const shot = async (name) => {
    await page.waitForTimeout(350);
    await page.screenshot({ path: "/tmp/" + prefix + "-" + name + ".png" });
    console.log(name, Date.now() - start);
  };
  await click('[data-speed="0"]');
  if (process.env.FULL) {
    await click('[data-page="设置"]');
    await click('[data-quality="0"]');
    assert.equal(
      await page.getAttribute('[data-quality="0"]', "aria-pressed"),
      "true",
    );
    await click('[data-quality="2"]');
    await click("#close");
    assert.equal(
      await page.evaluate(() => localStorage.getItem("sunnybay-quality")),
      "2",
    );
  }
  await shot("works");
  await page.mouse.move(624, 382);
  await page.mouse.wheel(0, -610);
  await shot("close");
  await click('[data-page="矿区"]');
  await click('[data-site="9"]');
  await shot("coast");
  await click('[data-zone="all"]');
  await shot("island");
  if (process.env.FULL) {
    await click("#home");
    await click("#rotate");
    await shot("turned");
    await click("#home");
    await page.setViewportSize({ width: 390, height: 800 });
    await shot("mobile");
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
