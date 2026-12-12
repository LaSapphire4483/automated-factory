import { terrain } from "./terrain.js";

// Piers hug the original coast. The underlying island generator still owns
// all ore and shoreline coordinates, including those of imported saves.
export const sides = ["west", "east"];
export const plots = [
  { cash: 12000, xp: 900 },
  { cash: 48000, xp: 3600 },
  { cash: 160000, xp: 12000 },
  { cash: 480000, xp: 36000 },
];
export const firstX = 20,
  plotWidth = 24,
  halfDepth = 21;
export const plotArea = plotWidth * (2 * halfDepth + 1);
export const bridges = [
  [-15, -10],
  [1, 3],
  [10, 15],
];
export const endX = (n) => firstX + plotWidth * (1 + n) - 1;
export const plotX = (side, n) =>
  (side === "east" ? 1 : -1) * (endX(n) - Math.floor(plotWidth / 2));
export function development() {
  return {
    west: 0,
    east: 0,
    storage: 0,
    logistics: 0,
    auto: false,
    stars: 0,
    sponsor: false,
    keepCash: 50000,
    keepXp: 5000,
  };
}
export const maxStage = 30;
export const capacity = (s) => 3 + s.development.storage;
export const transportFactor = (s) => 1 + s.development.logistics * 0.1;
export function validateDevelopment(s) {
  if (s.development === undefined) s.development = development();
  const d = s.development;
  const valid = (n, max = Number.MAX_SAFE_INTEGER) =>
    Number.isSafeInteger(n) && n >= 0 && n <= max;
  if (
    !d ||
    !valid(d.west, 2) ||
    !valid(d.east, 2) ||
    !valid(d.storage, maxStage) ||
    !valid(d.logistics, maxStage) ||
    typeof d.auto !== "boolean" ||
    typeof d.sponsor !== "boolean" ||
    !valid(d.stars) ||
    ((d.stars || d.sponsor) &&
      d.storage !== maxStage &&
      d.logistics !== maxStage) ||
    !valid(d.keepCash) ||
    !valid(d.keepXp) ||
    (s.level !== 3 && (d.storage || d.logistics || d.auto))
  )
    throw Error("厂区数据错误");
}
export function factoryRegion(seed, layout, dev = development()) {
  const base = terrain(seed, layout);
  const west = endX(dev.west),
    east = endX(dev.east);
  function land(x, z) {
    const r = base.land(x, z);
    if (r !== -2) return r;
    const a = Math.abs(x);
    if (x < -west || x > east || Math.abs(z) > halfDepth) return -2;
    if (
      a >= firstX ||
      (a >= 13 && bridges.some(([lo, hi]) => z >= lo && z <= hi))
    )
      return -1;
    return -2;
  }
  return { ...base, island: base, land, west, east };
}
export function quote(s, id) {
  const d = s.development;
  if (sides.includes(id)) return d[id] < 2 ? plots[d.west + d.east] : null;
  if (d.stars < Number.MAX_SAFE_INTEGER) {
    if (id === "fund" && d.storage === maxStage) return { cash: 100000, xp: 0 };
    if (id === "patent" && d.logistics === maxStage)
      return { cash: 0, xp: 10000 };
  }
  if (id === "storage" && d.storage < maxStage)
    return { cash: 6000 * (d.storage + 1), xp: 0 };
  if (id === "logistics" && d.logistics < maxStage)
    return { xp: 500 * (d.logistics + 1), cash: 0 };
  return null;
}
export function invest(s, id) {
  const price = quote(s, id);
  if (!price) return "项目已完成或不存在";
  if (!sides.includes(id) && s.level !== 3) return "请先完成全线提速";
  if (s.cash < price.cash || s.xp < price.xp) return "金币或研究点不足";
  s.cash -= price.cash;
  s.xp -= price.xp;
  if (id === "fund" || id === "patent") s.development.stars++;
  else s.development[id]++;
}

// Automation is opt-in. Never purchase land or spend the reserved balance.
export function reinvest(s) {
  const d = s.development;
  if (!d.auto || s.level !== 3) return;
  const orders = [
    d.sponsor && d.storage === maxStage ? "fund" : "storage",
    d.sponsor && d.logistics === maxStage ? "patent" : "logistics",
  ];
  for (const id of orders) {
    const cost = quote(s, id);
    if (!cost) continue;
    if (cost.cash && s.cash - cost.cash < d.keepCash) continue;
    if (cost.xp && s.xp - cost.xp < d.keepXp) continue;
    invest(s, id);
  }
}

export const milestones = [1, 5, 10, 25, 50];
export const starsShown = (n) => milestones.filter((goal) => n >= goal).length;
