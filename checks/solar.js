import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { solarFactory } from "./fixtures/solar.js";

const factory = solarFactory();
// Start with a late-game save and a primed line. Only earlier orders are credited.
factory.s.level = 3;
for (const [id, count] of [
  [6, 20],
  [11, 10],
  [18, 5],
  [19, 5],
])
  factory.s.sold[id] = factory.s.made[id] = count;
while (factory.s.t < 2000 && factory.s.sold[33] < 2) factory.tick();
assert.equal(factory.s.sold[33], 2);

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
  args: ["--enable-unsafe-swiftshader", "--no-sandbox"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(
    (save) => localStorage.setItem("sunnybay-v1-auto", save),
    JSON.stringify(factory.s),
  );
  await page.goto(process.env.URL || "http://localhost:3000");
  await page.waitForSelector(".tool");
  assert.equal(await page.locator("#taskname").textContent(), "海岛清洁能源");
  await page.click('[data-speed="4"]');
  await page.mouse.move(1080, 510);
  await page.mouse.down();
  await page.mouse.move(455, 380, { steps: 5 });
  await page.mouse.up();
  await page.mouse.move(100, 400);
  await page.screenshot({ path: "/tmp/solar.png" });
  await page.waitForFunction(
    () => document.querySelector("#taskname").textContent === "晴湾工业大亨",
    null,
    { timeout: 60000 },
  );
  await page.click('[data-speed="0"]');
  await page.screenshot({ path: "/tmp/solar-complete.png" });
  await page.click('[data-page="设置"]');
  await page.click("#save");
  const save = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("sunnybay-v1-manual")),
  );
  assert.ok(save.sold[33] >= 5);
  assert.equal(save.cash - factory.s.cash, 1650 * (save.sold[33] - 2));
  console.log(
    "Solar plants sold",
    save.sold[33],
    "Buildings",
    Object.keys(save.map).length,
  );
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
