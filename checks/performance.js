import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { solarFactory } from "./fixtures/solar.js";

const factory = solarFactory(),
  s = factory.s;
s.cash = 50000;
s.level = 3;
for (let i = 0; i < 600; i++) factory.tick();
// Stress the hidden area as well as a working production line.
for (let z = -15; z < 15; z++)
  for (let x = 21; x < 41; x++) {
    assert.equal(factory.build(x, z, 1, 0), undefined);
    const m = s.map[x + "," + z];
    m.out = (z + 15) % s.sold.length;
    m.p = 1;
  }
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
  args: ["--enable-unsafe-swiftshader", "--no-sandbox"],
});
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  const errors = [];
  page.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(-300));
  });
  await page.addInitScript(
    ({ save, q }) => {
      localStorage.setItem("sunnybay-v1-auto", save);
      localStorage.setItem("sunnybay-quality", q);
      const proto = WebGL2RenderingContext.prototype;
      let calls = 0,
        triangles = 0,
        context;
      for (const key of [
        "drawArrays",
        "drawElements",
        "drawArraysInstanced",
        "drawElementsInstanced",
      ]) {
        const draw = proto[key];
        proto[key] = function (...args) {
          context = this;
          calls++;
          triangles +=
            ((key.includes("Elements") ? args[1] : args[2]) *
              (key.includes("Instanced") ? args.at(-1) : 1)) /
            3;
          return draw.apply(this, args);
        };
      }
      // Drive the same simulation ticks regardless of the host GPU. Read back
      // one pixel so frame time includes completed work, not just submission.
      const raf = window.requestAnimationFrame.bind(window);
      const pending = [];
      window.requestAnimationFrame = (fn) => pending.push(fn);
      let clock;
      window.step = () =>
        new Promise((resolve) =>
          raf(() => {
            clock ??= performance.now();
            calls = triangles = 0;
            const start = performance.now();
            for (const fn of pending.splice(0)) fn((clock += 100));
            const cpu = performance.now() - start;
            if (calls)
              context.readPixels(
                1,
                1,
                1,
                1,
                context.RGBA,
                context.UNSIGNED_BYTE,
                new Uint8Array(4),
              );
            resolve({
              ms: Math.round(performance.now() - start),
              cpu: +cpu.toFixed(1),
              calls,
              triangles: Math.round(triangles),
            });
          }),
        );
    },
    { save: JSON.stringify(s), q: process.env.QUALITY || "1" },
  );
  const session = await page.context().newCDPSession(page);
  const memory = async () => {
    await session.send("HeapProfiler.collectGarbage");
    const { usedSize, backingStorageSize } = await session.send(
      "Runtime.getHeapUsage",
    );
    return {
      heapMB: +(usedSize / 1048576).toFixed(1),
      backingMB: +(backingStorageSize / 1048576).toFixed(1),
      nodes: (await session.send("Memory.getDOMCounters")).nodes,
    };
  };
  const step = () => page.evaluate(() => window.step());
  const sample = async (name, count, button) => {
    const rows = [];
    for (let n = 0; n < count; n++) {
      if (button)
        await page.evaluate((b) => document.querySelector(b).click(), button);
      rows.push(await step());
    }
    const median = (key) =>
      rows.map((r) => r[key]).sort((a, b) => a - b)[Math.floor(count / 2)];
    const data = Object.fromEntries(
      Object.keys(rows[0]).map((k) => [k, median(k)]),
    );
    console.log(name, JSON.stringify(data));
    return data;
  };
  await page.goto(process.env.URL || "http://localhost:4173/SunnyBay.html");
  assert.ok(await page.locator(".tool").count());
  console.log("factory", Object.keys(s.map).length);
  await sample("initial", 1);
  await step();
  console.log("resident", await memory());
  await sample("running", 7);
  await sample("rotating", 5, "#rotate");
  await page.evaluate(() => document.querySelector('[data-speed="0"]').click());
  await step();
  const paused = await sample("paused", 4);
  if (process.env.CHECK) assert.equal(paused.calls, 0);
  await sample("overview", 1, '[data-zone="all"]');
  await sample("home", 1, "#home");
  console.log("end", await memory());
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
