import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
  args: ["--enable-unsafe-swiftshader", "--no-sandbox"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1366, height: 768 },
  });
  const errors = [];
  page.on("pageerror", (err) => {
    errors.push(err);
    console.error(err);
  });
  page.on("console", (msg) => {
    if (msg.type() === "error") console.log(msg.text().slice(0, 280));
  });
  await page.goto(process.env.URL || "http://localhost:3000");
  await page.waitForSelector(".tool");
  await page.screenshot({ path: "/tmp/bay.png" });
  const click = (selector) => page.locator(selector).click({ timeout: 20000 });
  const pause = (ms) => page.waitForTimeout(ms);
  const at = (x, z) => {
    const scale = 768 / 13;
    return [
      683 + (Math.cos(0.51) * x - Math.sin(0.51) * (z - 0.58)) * scale,
      384 +
        (Math.sin(0.51) * x + Math.cos(0.51) * (z - 0.58)) *
          Math.sin(0.79) *
          scale,
    ];
  };
  const build = async (k, x, z) => {
    await click('[data-k="' + k + '"]');
    await page.mouse.click(...at(x, z));
  };
  await build(0, -4, -2);
  await build(1, -3, -2);
  await build(2, -2, -2);
  await build(1, -1, -2);
  await build(3, 0, -2);
  await page.keyboard.press("Escape");
  await click('[data-speed="4"]');
  await page.waitForFunction(
    () => +document.querySelector("#points").textContent >= 3,
    null,
    { timeout: 45000 },
  );
  await page.mouse.click(...at(-2, -2));
  await page.screenshot({ path: "/tmp/line.png" });
  console.log(await page.locator("#inspect").innerText());
  await page.waitForFunction(
    () => +document.querySelector("#points").textContent >= 20,
    null,
    { timeout: 45000 },
  );
  await click('[data-page="科技"]');
  await click("[data-study]:enabled");
  await click('[data-speed="0"]');
  await click('[data-page="设置"]');
  await click("#save");
  const state = async () =>
    page.evaluate(() => JSON.parse(localStorage.getItem("sunnybay-v1-manual")));
  const saved = await state();
  console.log("First ingot line", saved.sold, saved.cash);
  assert.equal(saved.level, 1);
  assert.ok(saved.sold[2] >= 7);
  assert.equal(saved.cash, 650 + saved.sold[2] * 10);
  page.on("dialog", (d) => d.accept());
  await click('[data-page="设置"]');
  await click("#reset");
  assert.equal(await page.locator("#money").textContent(), "1,000");
  await click('[data-page="设置"]');
  await click("#load");
  assert.equal(
    await page.locator("#money").textContent(),
    saved.cash.toLocaleString("en-US"),
  );
  await page.reload();
  await page.waitForSelector(".tool");
  assert.ok(
    !(await page.locator('[data-k="4"]').getAttribute("class")).includes(
      "locked",
    ),
  );
  if (process.env.EXTENDED) {
    await click('[data-speed="4"]');
    await build(7, 0, -2);
    await build(4, 0, -2);
    await build(1, 1, -2);
    await build(3, 2, -2);
    await page.waitForFunction(
      () =>
        Number(
          document.querySelector("#money").textContent.replaceAll(",", ""),
        ) >= 1310,
      null,
      { timeout: 65000 },
    );
    await click('[data-page="科技"]');
    await click("[data-study]:enabled");
    await build(7, 1, -2);
    await build(5, 1, -2);
    await build(0, -4, 2);
    await build(1, -3, 2);
    await build(2, -2, 2);
    await build(1, -1, 2);
    await build(4, 0, 2);
    await click('[data-k="1"]');
    await page.mouse.move(...at(1, 2));
    await page.mouse.down();
    await page.mouse.move(...at(1, -1), { steps: 10 });
    await page.mouse.up();
    await page.keyboard.press("Escape");
    await build(7, 2, -2);
    await click('[data-k="6"]');
    await page.keyboard.press("r");
    await page.mouse.click(...at(2, -2));
    await build(3, 3, -2);
    await page.mouse.click(...at(2, -1));
    await page.mouse.click(...at(2, -3));
    await page.keyboard.press("Escape");
    await pause(9200);
    await click('[data-page="设置"]');
    await click("#save");
    const advanced = await state();
    console.log("Two lines and splitter", advanced.sold);
    assert.ok(advanced.sold[6] >= 3, JSON.stringify(advanced.map));
    for (const id of ["3,-2", "2,-1", "2,-3"])
      assert.ok(advanced.map[id].n > 0);
    await click('[data-page="科技"]');
    await click("[data-study]:enabled");
    await page.waitForFunction(
      () => document.querySelector("#taskname").textContent === "航拍订单",
    );
    await page.mouse.move(500, 100);
    await pause(900);
    await click('[data-page="设置"]');
    await click("#save");
    const final = await state();
    assert.equal(final.level, 3);
    assert.ok(final.sold[6] >= 20);
    console.log("Order complete", final.sold[6], final.cash);
    await pause(2500);
    await page.mouse.move(550, 120);
    await page.screenshot({ path: "/tmp/factory.png" });
    await click('[data-speed="0"]');
    await click('[data-zone="all"]');
    await page.screenshot({ path: "/tmp/overview.png" });
    await click('[data-zone="north"]');
    await page.screenshot({ path: "/tmp/north.png" });
    // The north camera is 11 tiles above home. Build the complete drone line with UI tools.
    let dir = 0;
    async function north(k, x, z, d) {
      await page.keyboard.press(String(k + 1));
      while (dir !== d) {
        await page.keyboard.press("r");
        dir = (dir + 1) % 4;
      }
      await page.mouse.click(...at(x, z + 11));
    }
    for (const [k, x, z] of [
      [0, -4, -11],
      [2, -3, -11],
      [4, -2, -11],
      [1, -1, -11],
    ])
      await north(k, x, z, 0);
    for (const x of [0, 1]) {
      await north(0, x, -14, 1);
      await north(2, x, -13, 1);
      await north(1, x, -12, 1);
      await north(x ? 4 : 5, x, -11, 1);
    }
    await north(0, 4, -11, 1);
    await north(2, 4, -10, 2);
    await north(1, 3, -10, 2);
    await north(4, 2, -10, 2);
    await north(5, 1, -10, 2);
    await north(5, 0, -10, 1);
    await north(3, 0, -9, 1);
    await page.keyboard.press("Escape");
    await click('[data-speed="4"]');
    await page.waitForFunction(
      () => document.querySelector("#taskname").textContent === "晴湾工业大亨",
      null,
      { timeout: 45000 },
    );
    await page.screenshot({ path: "/tmp/drones.png" });
    await click('[data-page="设置"]');
    await click("#save");
    const flight = await state();
    assert.ok(flight.sold[11] >= 10);
    console.log("Drone order complete", flight.sold[11], flight.cash);
    await page.reload();
    await page.waitForFunction(
      () => document.querySelector("#taskname").textContent === "晴湾工业大亨",
    );
    await click('[data-zone="south"]');
    await page.screenshot({ path: "/tmp/south.png" });
  }
  await click("#plus");
  await click("#rotate");
  await page.setViewportSize({ width: 390, height: 800 });
  await click("#home");
  await page.screenshot({ path: "/tmp/phone.png" });
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
