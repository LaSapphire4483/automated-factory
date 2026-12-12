const names = [
  "采矿机",
  "传送带",
  "熔炉",
  "发货站",
  "冲压机",
  "组装厂",
  "分流器",
];
const price = [120, 10, 150, 60, 180, 320, 80],
  unlock = [0, 0, 0, 0, 1, 2, 1];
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
];
const value = [3, 4, 10, 12, 32, 38, 150, 5, 15, 45, 105, 450];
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
];
const dirs = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
];
const key = (x, z) => x + "," + z;
export const bounds = 18;
export const deposits = [
  [-4, -2, 0],
  [-4, 2, 1],
  [5, -4, 1],
  [6, 3, 0],
  [-7, -4, 1],
  [1, 7, 0],
  [-4, -11, 7],
  [0, -14, 1],
  [4, -11, 0],
  [4, 11, 7],
  [0, 14, 1],
  [-4, 11, 0],
];
function land(x, z) {
  const original =
    x * x + z * z <=
      94 + 10 * Math.sin(z * 0.9 + x * 0.4) + 6 * Math.cos(z * 0.7 - x) &&
    !(x <= -7 && z > 2) &&
    !(x >= 7 && z < 1 && z > -4);
  const peninsula = x * x + (Math.abs(z) - 11) ** 2 <= 43 + 3 * Math.cos(x + z);
  if (!original && !peninsula) return -2;
  for (const [a, b, i] of deposits)
    if ((x - a) ** 2 + (z - b) ** 2 <= 1) return i;
  return -1;
}
function fresh() {
  return {
    cash: 1000,
    xp: 0,
    level: 0,
    t: 0,
    sold: Array(goods.length).fill(0),
    made: Array(goods.length).fill(0),
    map: {},
  };
}
const costs = [20, 60, 100];
export function requirement(s) {
  if (s.level === 0 && s.sold[2] + s.sold[3] + s.sold[8] < 1)
    return "先出售 1 件金属锭或玻璃";
  if (s.level === 1 && s.sold[4] + s.sold[5] + s.sold[9] < 5)
    return "先出售 5 件齿轮、线圈或镜片";
  if (s.level === 2 && !s.sold[6]) return "先出售 1 台电机";
  return "";
}
function game(initial = fresh()) {
  let s = initial;
  function build(x, z, k, d) {
    let id = key(x, z),
      r = land(x, z);
    if (
      !Number.isInteger(x) ||
      !Number.isInteger(z) ||
      !Number.isInteger(k) ||
      k < 0 ||
      k > 7 ||
      !Number.isInteger(d) ||
      d < 0 ||
      d > 3
    )
      return "无效的建造指令";
    if (k === 7) {
      if (!s.map[id]) return "这里没有设备";
      s.cash += price[s.map[id].k];
      delete s.map[id];
      return;
    }
    if (r === -2) return "水域无法施工";
    if (s.map[id]) return "地块已占用";
    if (!k && r < 0) return "请放在铁矿、铜矿或石英矿上";
    if (unlock[k] > s.level) return "请先研究科技";
    if (s.cash < price[k]) return "资金不足，可拆除设备回收全款";
    s.cash -= price[k];
    s.map[id] = {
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
  function tick(onSale) {
    s.t++;
    let all = Object.values(s.map),
      speed = s.level === 3 ? 1.5 : 1;
    for (let m of all) {
      let { k } = m;
      if (k === 3) continue;
      if (k === 1 || k === 6) {
        if (m.out !== null && m.p < 1) {
          m.p = Math.min(1, m.p + speed / 8);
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
    }
    // Only items ready at the start of dispatch can cross a tile this tick.
    let ready = all.filter((m) => m.out !== null && m.p >= 1);
    for (let a = 0; a < ready.length; a++) {
      let m = ready[(a + s.t) % ready.length],
        i = m.out;
      for (let j = 0; j < (m.k === 6 ? 3 : 1); j++) {
        let side = (m.turn + j) % 3,
          d = (m.d + [0, 1, 3][side]) % 4;
        let [dx, dz] = dirs[d],
          b = s.map[key(m.x + dx, m.z + dz)];
        if (!b || !accepts(b, i)) continue;
        if (b.k === 3) {
          s.cash += value[i];
          onSale?.(b, value[i]);
          s.sold[i]++;
          s.xp += [1, 1, 3, 3, 6, 6, 15, 1, 3, 7, 12, 32][i];
          b.n++;
        } else if (b.k === 1 || b.k === 6) {
          b.out = i;
          b.p = 0;
          b.from = d;
        } else b.bag.push(i);
        if (m.k === 6) m.turn = (side + 1) % 3;
        if (m.k === 1 || m.k === 6) m.n++;
        m.out = null;
        m.p = 0;
        break;
      }
    }
  }
  return { s, build, study, tick };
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
  // Preserve the original seven product IDs and append new counters on v0.1 saves.
  if ([v?.sold, v?.made].every((a) => Array.isArray(a) && a.length === 7)) {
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
      m.bag?.length > 18 ||
      (!m.k && land(m.x, m.z) < 0) ||
      !nat(m.d) ||
      m.d > 3 ||
      !Array.isArray(m.bag) ||
      !m.bag.every(item) ||
      (m.product !== undefined && (!item(m.product) || !recipe(m))) ||
      !m.bag.every(
        (i) =>
          recipes.some(([k, need]) => k === m.k && need.includes(i)) &&
          m.bag.filter((j) => j === i).length <= 3,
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
  return v;
}
function recipe(m) {
  return recipes.find(
    ([k, need, product]) =>
      k === m.k &&
      (m.product === undefined || m.product === product) &&
      need.every(
        (i) =>
          m.bag.filter((j) => i === j).length >=
          need.filter((j) => i === j).length,
      ),
  );
}
function accepts(m, i) {
  if (m.k === 3) return true;
  if (m.k === 1 || m.k === 6) return m.out === null;
  if (m.bag.filter((j) => i === j).length >= 3) return false;
  return recipes.some(([k, need]) => k === m.k && need.includes(i));
}
