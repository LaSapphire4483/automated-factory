import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { fresh, game, read } from "../src/game.js";
const g = game(fresh(42));
g.s.level = 3;
g.s.cash = 2050000;
g.s.xp = 180000;
g.build(-11, -4, 0, 1);
delete g.s.development;
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
  args: ["--enable-unsafe-swiftshader", "--no-sandbox"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1366, height: 768 },
  });
  page.setDefaultTimeout(50000);
  const errors = [];
  page.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  page.on("console", (m) => {
    if (m.type() === "error") {
      errors.push(m.text().slice(-250));
      console.error(errors.at(-1));
    }
  });
  await page.addInitScript((save) => {
    if (!localStorage.getItem("sunnybay-v1-auto"))
      localStorage.setItem("sunnybay-v1-auto", save);
  }, JSON.stringify(g.s));
  await page.goto(process.env.URL || "http://localhost:4173/SunnyBay.html");
  const click = (selector) => page.locator(selector).click();
  const state = async () =>
    read(await page.evaluate(() => localStorage.getItem("sunnybay-v1-auto")));
  const shot = async (name) => {
    await page.waitForTimeout(250);
    await page.screenshot({ path: "/tmp/port-" + name + ".png" });
    console.log(name);
  };
  const open = () => click('[data-page="扩建"]');
  await click('[data-speed="0"]');
  await open();
  assert.match(await page.innerText(".siteSummary"), /2,064/);
  await shot("panel");
  await click('[data-buy="west"]');
  assert.equal((await state()).cash, g.s.cash - 12000);
  await click('[data-k="2"]');
  await page.mouse.click(700, 363);
  await shot("build");
  await page.keyboard.press("Escape");
  await click('[data-page="科技"]');
  await click("#longTerm");
  await click('[data-buy="storage"]');
  await click('[data-buy="logistics"]');
  await page.fill("#keepCash", "999999");
  await page.fill("#keepXp", "30000");
  await click("#autoInvest");
  await shot("research");
  await click("#surplus button");
  const save = await state();
  assert.equal(save.cash, g.s.cash - 12000 - 150 - 6000);
  assert.equal(save.xp, 180000 - 900 - 500);
  assert.equal(save.map["-55,0"].k, 2);
  assert.deepEqual(save.development, {
    west: 1,
    east: 0,
    storage: 1,
    logistics: 1,
    auto: true,
    keepCash: 999999,
    keepXp: 30000,
  });
  await page.reload();
  await click('[data-speed="0"]');
  await click('[data-zone="all"]');
  await shot("all");
  await open();
  assert.match(await page.innerText(".siteSummary"), /3,095/);
  await click('[data-jump="-18"]');
  await shot("bridge");
  await page.setViewportSize({ width: 390, height: 800 });
  await shot("phone");
  await open();
  await shot("mobile");
  await click('[data-jump="-55"]');
  await page.mouse.click(208, 362);
  await page.waitForSelector("#inspect:not([hidden])");
  assert.match(await page.innerText("#inspect"), /熔炉/);
  assert.deepEqual(errors, []);
  console.log("Expansion, upgrade, mobile navigation and reload OK");
} finally {
  await browser.close();
}
