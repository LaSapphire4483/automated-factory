import {
  carrier,
  recall,
  assign,
  advance,
  validateFleet,
  aircraft,
} from "./fleet.js";
import {
  development,
  validateDevelopment,
  invest,
  reinvest,
  capacity,
  transportFactor,
  factoryRegion,
  sides,
} from "./development.js";
import { dirs, key, land, bounds } from "./terrain.js";
export { bounds, deposits } from "./terrain.js";
const names = [
  "采矿机",
  "传送带",
  "熔炉",
  "发货站",
  "冲压机",
  "组装厂",
  "分流器",
  "精工台",
];
const price = [120, 10, 150, 60, 180, 320, 80, 230],
  unlock = [0, 0, 0, 0, 1, 2, 1, 1];
const goods = [
  "铁矿",
  "铜矿",
  "铁锭",
  "铜锭",
  "齿轮",
  "线圈",
  "电机",
  "石英",
  "玻璃",
  "镜片",
  "相机",
  "航拍无人机",
  "合金板",
  "电路板",
  "电池组",
  "车架",
  "控制器",
  "运输车",
  "无人货车",
  "巡检机器人",
  "铝土矿",
  "锂矿",
  "银矿",
  "铝锭",
  "锂盐",
  "银锭",
  "铝框",
  "银线",
  "锂电芯",
  "光伏片",
  "锂电模组",
  "太阳能板",
  "储能柜",
  "光储电站",
];
const value = [
  3, 4, 10, 12, 32, 38, 150, 5, 15, 45, 105, 450, 42, 98, 115, 135, 330, 460,
  1250, 720, 4, 6, 7, 13, 18, 20, 39, 57, 64, 125, 185, 275, 760, 1650,
];
const tech = ["精密冲压与分流", "电机装配", "全线提速 50%"];
const recipes = [
  [2, [0], 2, 20],
  [2, [1], 3, 20],
  [4, [2, 2], 4, 24],
  [4, [3, 3], 5, 24],
  [5, [4, 5], 6, 40],
  [2, [7], 8, 22],
  [4, [8, 8], 9, 30],
  [5, [9, 3], 10, 35],
  [5, [10, 6], 11, 50],
  [7, [2, 3], 12, 28],
  [7, [8, 5], 13, 32],
  [7, [5, 5], 14, 35],
  [7, [12, 4], 15, 36],
  [5, [13, 14], 16, 44],
  [5, [15, 6], 17, 50],
  [5, [17, 16], 18, 70],
  [5, [16, 10], 19, 58],
  [2, [20], 23, 20],
  [2, [21], 24, 24],
  [2, [22], 25, 24],
  [4, [23, 23], 26, 26],
  [4, [25, 25], 27, 26],
  [7, [23, 24], 28, 32],
  [7, [8, 27], 29, 36],
  [5, [28, 28], 30, 42],
  [5, [26, 29], 31, 48],
  [5, [30, 16], 32, 65],
  [5, [31, 32], 33, 80],
];
function fresh(seed = 0, layout = seed === 0 ? 3 : 5) {
  return {
    seed,
    layout,
    development: development(),
    cash: 1000,
    xp: 0,
    level: 0,
    t: 0,
    sold: Array(goods.length).fill(0),
    made: Array(goods.length).fill(0),
    map: {},
    fleet: [carrier(19)],
    reserve: [],
  };
}
const costs = [20, 60, 100];
export const partCount = (counts) =>
  [4, 5, 9, 12, 13, 14, 15, 26, 27, 28, 29].reduce((n, i) => n + counts[i], 0);
export const smeltCount = (counts) =>
  [2, 3, 8, 23, 24, 25].reduce((n, i) => n + counts[i], 0);
export function requirement(s) {
  if (s.level === 0 && smeltCount(s.sold) < 1) return "先出售 1 件熔炉产品";
  if (s.level === 1 && partCount(s.sold) < 5)
    return "先出售 5 件冲压机或精工台生产的零件";
  if (s.level === 2 && !s.sold[6]) return "先出售 1 台电机";
  return "";
}
function game(initial = fresh()) {
  const s = initial;
  let region = factoryRegion(s.seed, s.layout, s.development);
  // The saved map remains the source of truth. A padded grid removes
  // coordinate-string allocations at every blocked belt and splitter.
  let machines, stride, cells;
  const ready = [];
  const index = (x, z) => (z + bounds + 1) * stride + x + region.west + 1;
  function rebuild() {
    stride = region.west + region.east + 3;
    cells = new Array(stride * (2 * bounds + 3));
    machines = Object.values(s.map);
    for (const m of machines) cells[index(m.x, m.z)] = m;
  }
  rebuild();
  const land = (x, z) => region.land(x, z);
  const canReceive = (m, i) => accepts(m, i, capacity(s));
  function purchase(id) {
    const err = invest(s, id);
    if (err) return err;
    if (sides.includes(id)) {
      region = factoryRegion(s.seed, s.layout, s.development);
      rebuild();
    }
  }
  function build(x, z, k, d) {
    let id = key(x, z),
      r = land(x, z);
    if (
      !Number.isInteger(x) ||
      !Number.isInteger(z) ||
      !Number.isInteger(k) ||
      k < 0 ||
      k > names.length ||
      !Number.isInteger(d) ||
      d < 0 ||
      d > 3
    )
      return "无效的建造指令";
    if (k === names.length) {
      if (!s.map[id]) return "这里没有设备";
      s.cash += price[s.map[id].k];
      for (const u of s.fleet) if (u.from === id || u.to === id) recall(u);
      cells[index(x, z)] = undefined;
      machines = null;
      delete s.map[id];
      return;
    }
    if (r === -2) return "水域无法施工";
    if (s.map[id]) return "地块已占用";
    if (!k && r < 0) return "请放在矿床上，可点击「矿区」定位";
    if (unlock[k] > s.level) return "请先研究科技";
    if (s.cash < price[k]) return "资金不足，可拆除设备回收全款";
    s.cash -= price[k];
    machines = null;
    cells[index(x, z)] = s.map[id] = {
      x,
      z,
      k,
      d,
      bag: [],
      out: null,
      p: 0,
      turn: 0,
      n: 0,
      busy: 0,
      born: s.t,
    };
  }
  function study() {
    let l = s.level,
      c = costs[l];
    if (!c || s.xp < c || requirement(s)) return false;
    s.xp -= c;
    s.level++;
    return true;
  }
  function release(m) {
    if (m.k === 1 || m.k === 6) m.n++;
    m.out = null;
    m.p = 0;
  }
  function route(index, from, to) {
    if (!Object.hasOwn(s.map, from) || !Object.hasOwn(s.map, to))
      return "请选择已建造的设备";
    const a = s.map[from],
      b = s.map[to];
    if (!a.k && !compatible(b, land(a.x, a.z))) return "目标不接受该矿石";
    if (a.target !== undefined && !compatible(b, a.target))
      return "目标不接受指定的产品";
    if (
      a.k !== 0 &&
      a.k !== 1 &&
      a.k !== 6 &&
      a.k !== 3 &&
      !recipes.some(([k, , i]) => k === a.k && compatible(b, i))
    )
      return "两台设备的配方不匹配";
    return assign(s, index, from, to, compatible);
  }
  function enlist(m) {
    const i = s.reserve.indexOf(m.out);
    if (i < 0 || m.k !== 5) return;
    s.reserve.splice(i, 1);
    s.fleet.push(carrier(m.out));
    release(m);
  }
  function reserve(kind) {
    if (!aircraft.includes(kind)) return;
    if (s.reserve.includes(kind)) {
      s.reserve = s.reserve.filter((i) => i !== kind);
      return;
    }
    s.reserve.push(kind);
    const ready = Object.values(s.map).find((m) => m.k === 5 && m.out === kind);
    if (ready) enlist(ready);
  }
  function tick(onSale) {
    function receive(b, i, d) {
      if (b.k === 3) {
        s.cash += value[i];
        onSale?.(b, value[i]);
        s.sold[i]++;
        s.xp += [
          1, 1, 3, 3, 6, 6, 15, 1, 3, 7, 12, 32, 6, 12, 14, 16, 24, 32, 85, 50,
          1, 2, 2, 3, 4, 4, 7, 8, 10, 15, 18, 23, 55, 110,
        ][i];
        b.n++;
      } else if (b.k === 1 || b.k === 6) {
        b.out = i;
        b.p = 0;
        b.from = d;
      } else b.bag.push(i);
    }
    const before = s.cash;
    s.t++;
    let all = (machines ??= Object.values(s.map)),
      speed = s.level === 3 ? 1.5 : 1,
      transport = transportFactor(s);
    for (let m of all) {
      let { k } = m;
      if (k === 3) continue;
      if (k === 1 || k === 6) {
        if (m.out !== null && m.p < 1) {
          m.p += (speed * transport) / 8;
          m.busy++;
        }
        continue;
      }
      if (m.out !== null) continue;
      let r = k === 0 ? [0, [], land(m.x, m.z), 25] : recipe(m);
      if (!r) continue;
      m.busy++;
      if (k !== 0) m.product = r[2];
      m.p += speed / r[3];
      if (m.p < 1 - 1e-8) continue;
      for (let i of r[1]) m.bag.splice(m.bag.indexOf(i), 1);
      delete m.product;
      m.out = r[2];
      m.p = 1;
      m.n++;
      s.made[m.out]++;
      if (m.k === 5) enlist(m);
    }
    // Only items ready at the start of dispatch can cross a tile this tick.
    advance(s, canReceive, receive, release, transport);
    for (const m of all) if (m.out !== null && m.p >= 1) ready.push(m);
    for (let a = 0; a < ready.length; a++) {
      let m = ready[(a + s.t) % ready.length],
        i = m.out;
      for (let j = 0; j < (m.k === 6 ? 3 : 1); j++) {
        let side = (m.turn + j) % 3,
          d = (m.d + [0, 1, 3][side]) % 4;
        let [dx, dz] = dirs[d],
          b = cells[index(m.x + dx, m.z + dz)];
        if (!b || !canReceive(b, i)) continue;
        receive(b, i, d);
        // Keep fractional progress across consecutive belts so even small
        // speed upgrades shorten long routes. Blocked belts never bank time.
        if ((b.k === 1 || b.k === 6) && transport > 1) b.p = m.p - 1;
        if (m.k === 6) m.turn = (side + 1) % 3;
        release(m);
        break;
      }
    }
    for (const m of ready) if (m.p > 1) m.p = 1;
    ready.length = 0;
    if (s.cash > before) reinvest(s);
  }
  return {
    s,
    build,
    study,
    tick,
    get region() {
      return region;
    },
    route,
    reserve,
    purchase,
  };
}
export {
  names,
  price,
  unlock,
  goods,
  value,
  tech,
  recipes,
  dirs,
  key,
  land,
  costs,
  game,
  fresh,
  read,
  recipe,
  accepts,
};
function read(raw) {
  const v = JSON.parse(raw),
    nat = (n) => Number.isSafeInteger(n) && n >= 0,
    item = (i) => nat(i) && i < goods.length;
  // Legacy saves use the same product IDs but fewer counters.
  if (
    [7, 12, 20].some((n) =>
      [v?.sold, v?.made].every((a) => Array.isArray(a) && a.length === n),
    )
  ) {
    for (const a of [v.sold, v.made]) while (a.length < goods.length) a.push(0);
  }
  if (
    !v ||
    ![v.cash, v.xp, v.t, v.level].every(nat) ||
    v.level > 3 ||
    ![v.sold, v.made].every(
      (a) => Array.isArray(a) && a.length === goods.length && a.every(nat),
    ) ||
    !v.map ||
    Object.getPrototypeOf(v.map) !== Object.prototype
  )
    throw Error("存档格式错误");
  if (v.seed === undefined) v.seed = 0;
  if (v.layout === undefined) v.layout = 3;
  validateDevelopment(v);
  const { land } = factoryRegion(v.seed, v.layout, v.development);
  for (let [id, m] of Object.entries(v.map)) {
    if (
      !Number.isSafeInteger(m.x) ||
      !Number.isSafeInteger(m.z) ||
      id !== key(m.x, m.z) ||
      land(m.x, m.z) === -2 ||
      !nat(m.k) ||
      m.k >= names.length ||
      unlock[m.k] > v.level ||
      m.born > v.t ||
      m.busy > v.t - m.born ||
      m.bag?.length > goods.length * capacity(v) ||
      (!m.k && land(m.x, m.z) < 0) ||
      !nat(m.d) ||
      m.d > 3 ||
      !Array.isArray(m.bag) ||
      !m.bag.every(item) ||
      (m.target !== undefined &&
        !recipes.some(([k, , o]) => k === m.k && o === m.target)) ||
      (m.product !== undefined && (!item(m.product) || !recipe(m))) ||
      !m.bag.every(
        (i) =>
          recipes.some(([k, need]) => k === m.k && need.includes(i)) &&
          m.bag.filter((j) => j === i).length <= capacity(v),
      ) ||
      (m.out !== null &&
        m.k !== 1 &&
        m.k !== 6 &&
        (m.p !== 1 ||
          (m.k === 0
            ? m.out !== land(m.x, m.z)
            : !recipes.some(([k, , out]) => k === m.k && out === m.out)))) ||
      !(m.out === null || item(m.out)) ||
      !Number.isFinite(m.p) ||
      m.p < 0 ||
      m.p > 1 ||
      ![m.n, m.busy, m.born, m.turn].every(nat) ||
      m.turn > 2 ||
      (m.from !== undefined && (!nat(m.from) || m.from > 3))
    )
      throw Error("设备数据错误");
  }
  validateFleet(v);
  return v;
}
const recipesByKind = names.map((_, kind) =>
  recipes.filter((r) => r[0] === kind),
);
function recipe(m) {
  if (!m.bag.length) return;
  const target = m.product ?? m.target;
  for (const r of recipesByKind[m.k]) {
    if (target !== undefined && target !== r[2]) continue;
    const [a, b] = r[1],
      first = m.bag.indexOf(a);
    if (
      first >= 0 &&
      (b === undefined || m.bag.includes(b, a === b ? first + 1 : 0))
    )
      return r;
  }
}
function accepts(m, i, limit = 3) {
  if (m.k === 3) return true;
  if (m.k === 1 || m.k === 6) return m.out === null;
  let count = 0;
  for (const item of m.bag) if (i === item && ++count >= limit) return false;
  return compatible(m, i);
}
function compatible(m, i) {
  if ([1, 3, 6].includes(m.k)) return true;
  return recipesByKind[m.k].some(
    ([, need, out]) =>
      (m.target === undefined || m.target === out) && need.includes(i),
  );
}
