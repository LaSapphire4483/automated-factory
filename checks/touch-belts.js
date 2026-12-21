import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { fresh } from "../src/game.js";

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
  await page.addInitScript(
    (state) => localStorage.setItem("sunnybay-v1-auto", JSON.stringify(state)),
    fresh(),
  );
  await page.goto(process.env.URL || "http://127.0.0.1:4179");
  await page.locator('[data-speed="0"]').tap();
  await page.locator('[data-k="1"]').tap();
  const cash = () => page.locator("#money").innerText();
  const clickCell = (x, z) => {
    const a = 0.51,
      y = z - 0.58,
      scale = 844 / 18;
    return page.touchscreen.tap(
      195 + (Math.cos(a) * x - Math.sin(a) * y) * scale,
      422 + (Math.sin(a) * x + Math.cos(a) * y) * Math.sin(0.79) * scale,
    );
  };
  const client = await page.context().newCDPSession(page);
  const touch = (type, touchPoints) =>
    client.send("Input.dispatchTouchEvent", { type, touchPoints });
  const pinch = async (start, moved, remaining) => {
    await touch("touchStart", [start[0]]);
    await touch("touchStart", start);
    await touch("touchMove", moved);
    await touch("touchEnd", [remaining]);
    await touch("touchEnd", []);
  };
  const center = [
    { x: 155, y: 410, id: 0 },
    { x: 235, y: 410, id: 1 },
  ];
  const wider = [
    { x: 111, y: 420, id: 0 },
    { x: 280, y: 410, id: 1 },
  ];
  await pinch(center, wider, wider[0]);
  await pinch(wider, center, center[1]);
  assert.equal(await cash(), "1,000");
  assert.equal(await page.locator("#beltBuild").isDisabled(), true);
  await page.locator("#home").tap();
  await clickCell(0, 0);
  assert.equal(await cash(), "1,000");
  assert.equal(await page.locator(".belt-plan-dot:visible").count(), 1);
  await pinch(center, wider, wider[0]);
  assert.equal(await page.locator(".belt-plan-dot:visible").count(), 1);
  assert.equal(await cash(), "1,000");
  await page.locator("#home").tap();
  await clickCell(2, 1);
  assert.equal(await page.locator(".belt-plan-dot:visible").count(), 4);
  await page.locator("#beltTurn").tap();
  await page.locator("#beltUndo").tap();
  assert.equal(await page.locator(".belt-plan-dot:visible").count(), 1);
  await clickCell(2, 1);
  await page.locator("#beltBuild").tap();
  assert.equal(await cash(), "960");
  await page.locator('[data-page="设置"]').tap();
  await page.locator("#save").tap();
  const saved = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("sunnybay-v1-manual")),
  );
  assert.deepEqual(Object.keys(saved.map).sort(), ["0,0", "0,1", "1,1", "2,1"]);
  assert.deepEqual(
    Object.values(saved.map).map((m) => m.d),
    [1, 0, 0, 0],
  );
  assert.deepEqual(errors, []);
  console.log(
    "390×844 touchscreen: pinch in both directions (including one finger lifting first), draft, switch elbow, undo, confirm and saved belt directions passed",
  );
} finally {
  await browser.close();
}
