import { beltPlan, beltPlanDetails } from "./beltPlan";
import { developmentPanel } from "./developmentPanel";
import { capacity } from "./development";
import { fleetPanel } from "./fleetPanel";
import { mapPicker } from "./mapPicker";
import { randomSeed, ores } from "./terrain";
import "./style.css";
import {
  createElement,
  Dices,
  Bot,
  Map as MapIcon,
  FlaskConical,
  Mountain,
  PackageCheck,
  Pause,
  Play,
  Settings,
  Flag,
  ChevronUp,
  ChartNoAxesCombined,
  BookOpen,
  LocateFixed,
  RotateCw,
  Plus,
  Minus,
  X,
  LockKeyhole,
  Hammer,
  Mouse,
  Move,
  Orbit,
} from "lucide";
import {
  game,
  read,
  requirement,
  partCount,
  smeltCount,
  key,
  fresh,
  names,
  price,
  unlock,
  goods,
  tech,
  costs,
  value,
  recipe,
  recipes,
  dirs,
} from "./game";
import { world } from "./world";
const icons = {
  Dices,
  Bot,
  Map: MapIcon,
  FlaskConical,
  Mountain,
  PackageCheck,
  Pause,
  Play,
  Settings,
  Flag,
  ChevronUp,
  ChartNoAxesCombined,
  BookOpen,
  LocateFixed,
  RotateCw,
  Plus,
  Minus,
  X,
  LockKeyhole,
  Hammer,
  Mouse,
  Move,
  Orbit,
};
const $ = (s) => document.querySelector(s),
  $$ = (s) => [...document.querySelectorAll(s)];
const svg = (name) => createElement(icons[name]).outerHTML;
for (const el of $$("[data-icon]")) el.innerHTML = svg(el.dataset.icon);
const canvas = $("#bay"),
  dialog = $("dialog"),
  article = $("article");
const prefix = "sunnybay-v1-";
let g = game(fresh(randomSeed())),
  s = g.s,
  tool = -1,
  dispatch = null,
  dir = 0,
  speed = 1,
  lastSpeed = 1,
  hover = null,
  selected = null,
  toastId;
// One counter per simulation tick, independent of factory throughput.
const shipments = new Uint32Array(600);
let rate = 0,
  elapsed = 0,
  clock = 0,
  protectedSave = false;
function toast(msg) {
  $("#toast").textContent = msg;
  $("#toast").hidden = false;
  clearTimeout(toastId);
  toastId = setTimeout(() => ($("#toast").hidden = true), 2400);
}
try {
  const raw = localStorage.getItem(prefix + "auto");
  if (raw) s = read(raw);
  g = game(s);
} catch {
  protectedSave = true;
  toast("自动存档读取失败，已保留原档");
}
function save(slot) {
  if (slot === "auto" && protectedSave) return;
  try {
    localStorage.setItem(prefix + slot, JSON.stringify(s));
    if (slot === "manual") toast("已保存到本机");
  } catch {
    protectedSave = true;
    toast("保存失败，请检查浏览器存储权限或空间");
  }
}
const view = init();
function init() {
  try {
    return world(canvas, g.region);
  } catch (e) {
    $("#toast").hidden = false;
    $("#toast").textContent = "3D 初始化失败，请启用 WebGL 2 和硬件加速后刷新";
    throw e;
  }
}
const img = (i) =>
  '<img draggable="false" alt="" src="' + view.thumbnails[i] + '">';
let marks = [];
function markers() {
  for (const mark of marks) mark.el.remove();
  marks = g.region.deposits.map(([x, z]) => {
    const el = document.createElement("div"),
      i = g.region.land(x, z);
    el.innerHTML = img(i + names.length) + goods[i];
    $("#markers").append(el);
    return { x, z, el };
  });
}
markers();
const flow = new Map();
function direction(d) {
  const [x, z] = dirs[d],
    a = view.screen(0, 0),
    b = view.screen(x, z);
  return Math.atan2(b[1] - a[1], b[0] - a[0]);
}
function labels() {
  const active = new Set();
  const angles = dirs.map((_, i) => direction(i));
  function arrow(id) {
    const m = s.map[id];
    if (!m || m.k === 3 || m.k === 1) return;
    const [dx, dz] = dirs[m.d];
    const [x, y] = view.screen(m.x + 0.48 * dx, m.z + 0.48 * dz, 0.78);
    if (x < -12 || x > innerWidth + 12 || y < -12 || y > innerHeight + 12)
      return;
    active.add(id);
    if (!flow.has(id)) {
      const node = document.createElement("span");
      node.className = "flow";
      node.textContent = "➜";
      $("#markers").append(node);
      flow.set(id, node);
    }
    const node = flow.get(id);
    node.style.left = x + "px";
    node.style.top = y + "px";
    node.style.transform =
      "translate(-50%,-50%) rotate(" + angles[m.d] + "rad)";
  }
  if (tool >= 0) for (const id in s.map) arrow(id);
  else if (selected) arrow(key(...selected));
  for (const [id, node] of flow)
    if (!active.has(id)) {
      node.remove();
      flow.delete(id);
    }
  if ($("#bearing"))
    $("#bearing").style.transform = "rotate(" + direction(dir) + "rad)";

  for (const { x, z, el } of marks) {
    const [a, b] = view.screen(x, z, 0.96);
    el.style.left = a + "px";
    el.style.top = b + "px";
    el.hidden =
      !!s.map[key(x, z)] ||
      tool > 0 ||
      a < 33 ||
      a > innerWidth - 33 ||
      b < 78 ||
      b > innerHeight - 153;
  }
}
const tips = [
  "点击矿格开采 · 用矿区按钮定位",
  "沿箭头运输，可按住拖动铺设",
  "冶炼矿石、熔制玻璃或提取锂盐",
  "接收任意货物，自动换取资金与研究点",
  "将两份同类材料压制成零件",
  "组装电机、车辆、机器人和光储设备",
  "向前、右、左轮流送货，跳过堵塞出口",
  "制造精密部件、锂电芯或光伏片",
  "全额退回造价，机内货物会清空",
];
function dock() {
  $("#tools").innerHTML = names
    .concat("拆除")
    .map((name, k) => {
      const locked = unlock[k] > s.level;
      return (
        '<button data-k="' +
        k +
        '" title="' +
        tips[k] +
        '" class="tool ' +
        (locked ? "locked" : "") +
        '"><kbd>' +
        (k === names.length ? "X" : k + 1) +
        "</kbd>" +
        (k === names.length ? svg("Hammer") : img(k)) +
        name +
        (locked
          ? svg("LockKeyhole")
          : k === names.length
            ? "<small>全额返还</small>"
            : "<strong>" + price[k] + "</strong>") +
        "</button>"
      );
    })
    .join("");
  $$(".tool").forEach(
    (b, k) => (b.onclick = () => choose(tool === k ? -1 : k)),
  );
}
let touchBuild = matchMedia("(pointer: coarse)").matches;
let beltPoints = [],
  verticalFirst = false;
const beltDots = [];
function syncBeltPlan() {
  const controls = $("#beltBuild");
  if (!controls) {
    for (const node of beltDots) node.hidden = true;
    return;
  }
  const route = beltPlan(beltPoints, verticalFirst);
  const plan = beltPlanDetails(route, s, g.region.land, price[1]);
  const { error, tiles, source, target, redirect } = plan;
  const hasWork = tiles.length > 0 || !!redirect;
  const costText = tiles.length + " 格 · " + tiles.length * price[1];
  $("#beltStatus").textContent =
    error ||
    (!beltPoints.length
      ? "点起点"
      : beltPoints.length === 1
        ? source
          ? "点终点，连接" + names[source.k]
          : "点终点或拐角"
        : (target ? "接入" + names[target.k] + " · " : "") +
          (redirect ? "改向 · " : "") +
          (hasWork ? costText : "已连接"));
  controls.disabled = !hasWork || !!error;
  controls.textContent = redirect && !tiles.length ? "改向" : "铺带";
  $("#beltTurn").disabled = beltPoints.length < 2;
  $("#beltUndo").disabled = !beltPoints.length;
  // Do not show arrows inside the target device. The adjacent belt's
  // direction is calculated using the selected target tile.
  const preview = error
    ? route || []
    : (route || []).filter(
        (cell, i) =>
          !(i === 0 && source && source.k !== 1) &&
          !(i === route.length - 1 && target),
      );
  const angles = preview.length ? dirs.map((_, i) => direction(i)) : [];
  for (const [i, cell] of preview.entries()) {
    if (!beltDots[i]) {
      const node = document.createElement("span");
      node.className = "belt-plan-dot";
      node.textContent = "➜";
      $("#markers").append(node);
      beltDots.push(node);
    }
    const node = beltDots[i];
    const [x, y] = view.screen(cell.x, cell.z, 0.3);
    node.hidden = false;
    const rotation = angles[route.length === 1 ? (source?.d ?? dir) : cell.d];
    node.style.transform =
      "translate(" +
      x +
      "px," +
      y +
      "px) translate(-50%,-50%) rotate(" +
      rotation +
      "rad)";
    node.dataset.invalid = String(!!error);
  }
  for (let i = preview.length; i < beltDots.length; i++)
    beltDots[i].hidden = true;
}
function registerBeltPoint(at) {
  if (beltPoints.at(-1)?.every((v, i) => v === at[i])) return;
  const next = [...beltPoints, at];
  if (!beltPlan(next, verticalFirst)) return toast("路线太长，请分段铺设");
  beltPoints = next;
  syncBeltPlan();
}
function commitBeltPlan() {
  if (tool !== 1 || !beltPoints.length) return;
  const route = beltPlan(beltPoints, verticalFirst);
  const { error, tiles, redirect, target } = beltPlanDetails(
    route,
    s,
    g.region.land,
    price[1],
  );
  if (error) return toast(error);
  if (!tiles.length && !redirect) return;
  if (route.length === 1 && tiles.length) tiles[0].d = dir;
  for (const { x, z, d } of tiles) g.build(x, z, 1, d);
  // Keep the existing belt's cargo, counters and identity. Rebuild no
  // machine and charge nothing for this intentional, confirmed rotation.
  if (redirect) redirect.machine.d = redirect.d;
  beltPoints = [];
  syncBeltPlan();
  hover = null;
  refresh();
  toast(
    (target ? "已接入" + names[target.k] + " · " : "") +
      (tiles.length ? "已铺设 " + tiles.length + " 格运输带" : "已调整方向"),
  );
}
function choose(k) {
  if (unlock[k] > s.level) return page("科技");
  dispatch = null;
  if (k !== tool) {
    beltPoints = [];
    verticalFirst = false;
  }
  tool = k;
  selected = null;
  hover = null;
  canvas.style.cursor = tool < 0 ? "grab" : "crosshair";
  $$(".tool").forEach((b, i) => b.classList.toggle("selected", tool === i));
  const hint = $("#hint");
  hint.innerHTML =
    tool < 0
      ? innerWidth < 680
        ? "单指平移 · 双指缩放 · 轻触设备查看"
        : svg("Move") +
          "拖动平移　" +
          svg("Orbit") +
          "右键旋转　" +
          svg("Mouse") +
          "滚轮缩放"
      : tool === 1 && touchBuild
        ? '<span id="beltStatus" aria-live="polite"></span><button id="beltTurn">换拐向</button><button id="beltUndo">退一步</button><button id="beltBuild">铺带</button><button id="cancel">取消</button>'
        : tips[tool] +
          (tool < names.length && tool !== 3
            ? '<button id="turn">' +
              svg("RotateCw") +
              ' R <span id="bearing">➜</span></button>'
            : "") +
          '<button id="cancel">取消</button>';
  if ($("#turn"))
    $("#turn").onclick = () => {
      const at = hover;
      dir = (dir + 1) % 4;
      choose(tool);
      hover = at;
    };
  if ($("#cancel")) $("#cancel").onclick = () => choose(-1);
  if ($("#beltBuild")) {
    $("#beltBuild").onclick = commitBeltPlan;
    $("#beltUndo").onclick = () => {
      beltPoints.pop();
      syncBeltPlan();
    };
    $("#beltTurn").onclick = () => {
      verticalFirst = !verticalFirst;
      syncBeltPlan();
    };
  }
  syncBeltPlan();
  labels();
  inspect();
}
function refresh() {
  view.sync(s);
  labels();
  hud();
}
function replace(state) {
  g = game(state);
  s = g.s;
  view.switchIsland(g.region);
  markers();
  dir = 0;
  beltPoints = [];
  verticalFirst = false;
  view.home();
  delete $("#inspect").dataset.id;
  $$(".profit").forEach((el) => el.remove());
  shipments.fill(0);
  rate = 0;
  elapsed = 0;
  protectedSave = false;
  dock();
  choose(-1);
  refresh();
  save("auto");
}
function inspect() {
  const el = $("#inspect"),
    m = selected && s.map[key(...selected)];
  if (dispatch) {
    el.hidden = true;
    return;
  }
  el.hidden = !m;
  if (!m) return;
  const status =
    m.k === 3
      ? "自动出售"
      : m.out !== null && m.p >= 1
        ? s.fleet.some((u) => u.from === key(m.x, m.z))
          ? "等待取货"
          : "出口堵塞"
        : m.k === 0 || recipe(m) || m.out !== null
          ? "运行中"
          : "等待来料";
  const count =
    m.k === 3 ? "已出售" : m.k === 1 || m.k === 6 ? "已转运" : "已生产";
  const text =
    '<div class="row"><b>' +
    names[m.k] +
    " · " +
    status +
    '</b><button id="hide">' +
    svg("X") +
    "</button></div>" +
    (recipe(m) ? "加工中 · " + goods[recipe(m)[2]] : tips[m.k]) +
    "<br>" +
    count +
    " " +
    m.n +
    (m.k !== 3
      ? "　利用率 " +
        Math.round((m.busy / Math.max(1, s.t - m.born)) * 100) +
        "%"
      : "") +
    (m.bag.length
      ? "<br>库存 " +
        [...new Set(m.bag)]
          .map(
            (i) =>
              goods[i] +
              " × " +
              m.bag.filter((j) => j === i).length +
              "/" +
              capacity(s),
          )
          .join("、")
      : "") +
    (m.out !== null ? "<br>货物 " + goods[m.out] : "") +
    (recipes.some(([k]) => k === m.k)
      ? '<button id="spec">配方 · ' +
        (goods[m.target] || "自动选择") +
        " ›</button>"
      : "") +
    '<div class="row">' +
    (m.k !== 3
      ? '<button class="primary" id="redirect">旋转 ' +
        ["→", "↓", "←", "↑"][m.d] +
        "</button>"
      : "") +
    '<button id="remove" class="danger">拆除 +' +
    price[m.k] +
    "</button></div>";
  if (el.dataset.last === text && el.dataset.id === key(...selected)) return;
  el.dataset.id = key(...selected);
  el.dataset.last = text;
  el.innerHTML = text;
  if ($("#spec")) $("#spec").onclick = () => page("指定配方");
  $("#hide").onclick = () => choose(-1);
  if ($("#redirect"))
    $("#redirect").onclick = () => {
      m.d = (m.d + 1) % 4;
      refresh();
    };
  $("#remove").onclick = () => {
    g.build(m.x, m.z, names.length, 0);
    choose(-1);
    refresh();
  };
}
function total() {
  return s.sold.reduce((a, b) => a + b, 0);
}
function hud() {
  for (const [id, n, title] of [
    ["#money", s.cash, "金币"],
    ["#points", s.xp, "研究点"],
  ]) {
    const el = $(id);
    if (el.dataset.amount === String(n)) continue;
    el.dataset.amount = n;
    const exact = n.toLocaleString("en-US");
    el.title = title + " " + exact;
    const short =
      n >= 1e8
        ? Math.floor(n / 1e7) / 10 + "亿"
        : Math.floor(n / 1000) / 10 + "万";
    el.textContent = n >= 100000 ? short : id === "#money" ? exact : n;
  }
  if ($("#rate").textContent !== String(rate)) $("#rate").textContent = rate;
  $('[data-page="科技"]').classList.toggle(
    "ready",
    s.xp >= costs[s.level] && !requirement(s),
  );
  function has(k) {
    for (const id in s.map) if (s.map[id].k === k) return true;
    return false;
  }
  const ingot = smeltCount(s.sold),
    part = partCount(s.sold);
  let title, steps;
  if (!total()) {
    title = "第一条生产线";
    steps = [
      ["在矿床上放置采矿机", has(0)],
      ["铺传送带或派机器人", has(1) || s.fleet.some((u) => u.from !== null)],
      ["连接发货站，出售货物", false],
    ];
  } else if (!s.level) {
    title = "熔炉投产";
    steps = [
      ["在发货前接入熔炉", has(2) || ingot],
      ["出售一件熔炉产品", ingot],
      ["研究精密冲压 " + Math.min(s.xp, 20) + " / 20", s.xp >= 20],
    ];
  } else if (s.level === 1) {
    title = "精密零件";
    steps = [
      ["制造零件", partCount(s.made)],
      ["出售零件 " + Math.min(part, 5) + " / 5", part >= 5],
      ["研究电机装配 " + Math.min(s.xp, 60) + " / 60", s.xp >= 60],
    ];
  } else if (s.sold[6] >= 20 && s.level === 3 && s.sold[11] >= 10) {
    if (s.sold[18] >= 5 && s.sold[19] >= 5) {
      title = s.sold[33] >= 5 ? "晴湾工业大亨" : "海岛清洁能源";
      steps = [
        ["组装太阳能板", s.made[31]],
        ["制造储能柜", s.made[32]],
        ["交付光储电站 " + Math.min(s.sold[33], 5) + " / 5", s.sold[33] >= 5],
      ];
    } else {
      title = "智慧物流";
      steps = [
        ["组装控制器", s.made[16]],
        ["交付无人货车 " + Math.min(s.sold[18], 5) + " / 5", s.sold[18] >= 5],
        ["交付巡检机器人 " + Math.min(s.sold[19], 5) + " / 5", s.sold[19] >= 5],
      ];
    }
  } else if (s.sold[6] >= 20 && s.level === 3) {
    title = "航拍订单";
    steps = [
      ["用石英制成玻璃和镜片", s.made[9]],
      ["镜片和铜锭组装相机", s.made[10]],
      ["交付无人机 " + Math.min(s.sold[11], 10) + " / 10", s.sold[11] >= 10],
    ];
  } else {
    title = "电机订单";
    steps = [
      ["两路零件接入组装厂", s.made[6]],
      ["交付电机 " + Math.min(s.sold[6], 20) + " / 20", s.sold[6] >= 20],
      ["研究全线提速", s.level === 3],
    ];
  }
  $("#taskname").textContent = title;
  const text =
    steps
      .map(
        ([t, b]) =>
          '<div class="step ' + (b ? "done" : "") + '">' + t + "</div>",
      )
      .join("") +
    '<div class="track"><div style="width:' +
    (steps.filter((a) => a[1]).length / steps.length) * 100 +
    '%"></div></div>';
  if ($("#steps").dataset.last !== text) {
    $("#steps").dataset.last = text;
    $("#steps").innerHTML = text;
  }
  inspect();
}
$("#fold").onclick = () => $("#mission").classList.toggle("folded");
if (innerWidth < 680 || innerHeight < 520) $("#fold").click();
function dispatchHint() {
  const info = dispatch.from === null ? "① 点选取货设备" : "② 点选收货设备";
  $("#hint").innerHTML =
    svg("Bot") +
    " #" +
    (dispatch.index + 1) +
    " · " +
    info +
    '<button id="cancel">取消</button>';
  $("#cancel").onclick = () => choose(-1);
  canvas.style.cursor = "crosshair";
}
function page(name, research = false) {
  $(".heading b").textContent = name;
  dialog.scrollTop = 0;
  if (name === "扩建") {
    developmentPanel(
      article,
      g,
      (x, z, message) => {
        dialog.close();
        camera(() => view.focus(x, z));
        if (message) toast(message);
      },
      (message) => {
        view.switchIsland(g.region);
        refresh();
        if (message) {
          dialog.close();
          toast(message);
        }
        save("auto");
      },
      research,
    );
  } else if (name === "运输") {
    choose(-1);
    fleetPanel(
      article,
      g,
      img,
      (index) => {
        dialog.close();
        dispatch = { index, from: null };
        dispatchHint();
      },
      (m) => {
        dialog.close();
        camera(() => view.focus(m.x, m.z));
      },
    );
  } else if (name === "矿区") {
    const sources = g.region.deposits;
    article.innerHTML =
      "<p>选择矿区跳转到对应位置。每个矿格都可以独立放一台采矿机。</p>" +
      ores
        .map(
          (i) =>
            '<div class="row oreRow"><strong>' +
            img(names.length + i) +
            goods[i] +
            "</strong><div>" +
            sources
              .map(([x, z, t], id) =>
                t !== i
                  ? ""
                  : '<button data-ore="' +
                    i +
                    '" data-site="' +
                    id +
                    '">' +
                    (Math.abs(z) < 8 ? "中" : z < 0 ? "北" : "南") +
                    (x < 0 ? "西" : "东") +
                    " " +
                    x +
                    ", " +
                    z +
                    "</button>",
              )
              .join("") +
            "</div></div>",
        )
        .join("");
    $$("[data-site]").forEach(
      (b) =>
        (b.onclick = () => {
          const [x, z] = sources[Number(b.dataset.site)];
          dialog.close();
          camera(() => view.focus(x, z));
        }),
    );
  } else if (name === "新地图") {
    mapPicker(article, s.seed, (seed) => {
      replace(fresh(seed));
      dialog.close();
      toast("新岛已生成 · 种子 " + seed);
    });
  } else if (name === "指定配方") {
    const m = s.map[key(...selected)];
    article.innerHTML =
      "<p>指定后只接收配方需要的原料。正在加工的批次会先完成，已有库存保留。</p>" +
      '<button data-output="" class="' +
      (m.target === undefined ? "primary" : "") +
      '">自动选择</button>' +
      recipes
        .filter(([k]) => k === m.k)
        .map(
          ([, need, out]) =>
            '<div class="row"><span>' +
            img(names.length + out) +
            goods[out] +
            "<br><small>" +
            need.map((i) => goods[i]).join(" + ") +
            '</small></span><button data-output="' +
            out +
            '" class="' +
            (out === m.target ? "primary" : "") +
            '">' +
            (out === m.target ? "已选" : "选择") +
            "</button></div>",
        )
        .join("");
    $$("[data-output]").forEach(
      (b) =>
        (b.onclick = () => {
          if (b.dataset.output === "") delete m.target;
          else m.target = Number(b.dataset.output);
          dialog.close();
          inspect();
          save("auto");
        }),
    );
  } else if (name === "科技") {
    article.innerHTML =
      "<p>出售货物获得研究点。加工越深入，单件回报越高。当前拥有 " +
      s.xp +
      " 点。" +
      requirement(s) +
      "</p>" +
      tech
        .map(
          (t, i) =>
            '<div class="row"><div>' +
            ("0" + (i + 1)) +
            "　" +
            t +
            "<br><small>" +
            [
              "解锁冲压机、精工台与分流器",
              "解锁组装厂及全部终端产品",
              "提升生产速度与传送速度",
            ][i] +
            '</small></div><button class="primary" ' +
            (s.level !== i || s.xp < costs[i] || requirement(s)
              ? "disabled"
              : "") +
            " data-study>" +
            (s.level > i ? "已完成" : costs[i] + " 点研究") +
            "</button></div>",
        )
        .join("");
    article.insertAdjacentHTML(
      "beforeend",
      '<button id="longTerm">长期研发 · 车间扩仓与物流提速 ›</button>',
    );
    $("#longTerm").onclick = () => page("扩建", true);
    $$("[data-study]").forEach(
      (b) =>
        (b.onclick = () => {
          if (g.study()) {
            dock();
            choose(-1);
            hud();
            dialog.close();
            toast("研究完成 · " + tech[s.level - 1]);
            save("auto");
          }
        }),
    );
  } else if (name === "统计") {
    article.innerHTML =
      "<p>设备 " +
      Object.keys(s.map).length +
      " 台　累计出货 " +
      total() +
      " 件　近一分钟 " +
      rate +
      ' 件</p><div class="row">物品<span>生产 / 售出 / 单价</span></div>' +
      goods
        .map(
          (n, i) =>
            '<div class="row"><span>' +
            img(names.length + i) +
            n +
            "</span><span>" +
            s.made[i] +
            "　/　" +
            s.sold[i] +
            "　/　" +
            value[i] +
            "</span></div>",
        )
        .join("");
  } else if (name === "手册") {
    article.innerHTML =
      "<b>在随机地图上开工</b><p>点击上方「换岛」预览种子，输入 0 可回到经典岛。先手动保存，可以保留原工厂。</p><b>从矿床到发货站</b><p>点击右侧「矿区」查找六种矿物。把采矿机放在矿床上，沿出口箭头放传送带或加工设备，最后接发货站。不同原料可以从不同方向输入。</p><b>海上厂区</b><p>打开「扩建」跳到东港或西港。沿桥铺设传送带，把岛上的矿运到厂区。长线可以跨区铺设。完成全线提速后，可在长期研发中扩仓、加快物流或设置自动投入。</p><b>生产配方</b><p>设备按来料自动选配方，也可空手点选设备指定配方。精工台可为相邻的精工台供料。例如用铁锭和铜锭做合金板，再配齿轮做车架。组装厂也能串联。物流订单完成后，再交付 5 座光储电站。以下为提速前的生产时间。</p>" +
      '<div class="filters"><button class="active" data-filter="0">全部</button><button data-filter="1">光储</button><button data-filter="2">物流</button><button data-filter="3">基础</button></div>' +
      recipes
        .map(
          ([k, inputs, out, t]) =>
            '<div class="row" data-recipe="' +
            (out >= 23 ? 1 : out >= 12 ? 2 : 3) +
            '"><span>' +
            img(names.length + out) +
            goods[out] +
            "</span><span>" +
            inputs.map((i) => goods[i]).join(" + ") +
            "<br><small>" +
            names[k] +
            " · " +
            t / 10 +
            " 秒</small></span></div>",
        )
        .join("") +
      "<br><b>机器人运输</b><p>开局配有一台巡检机器人。点「运输」派单，依次点击取货设备和收货设备。机器人可跨越建筑，优先取走已完成的货物。返程时普通出口照常运行。要扩充机队，请在运输面板选择留用，组装厂下一台机器人或无人机会自动入队。拆除航线端点会召回机组，机上货物将在下次派单时送出。</p><b>物流与操作</b><p>分流器依次尝试前、右、左。出口堵塞时检查方向、配方和下游库存。拆除返还全款，清空机内货物。</p><p>空手点设备查看或旋转。1–8 建造，R 转向，X 拆除，Esc 取消，空格暂停。按住拖动连续铺带，右键拖动改变视角，Q / E 旋转，M 查看全岛，H 复位。触屏双指捏合缩放。打开面板时模拟暂停。</p>";
  } else {
    article.innerHTML =
      '<p>每 15 秒自动保存在当前浏览器。手动存档单独保留，读取会替换当前进度。</p><div class="row"><button id="save" class="primary">手动保存</button><button id="load">读取手动存档</button></div><div class="row quality">画质<button data-quality="0">流畅</button><button data-quality="1">均衡</button><button data-quality="2">精细</button></div><div class="row">v0.7.1 · 种子 ' +
      s.seed +
      '<button class="danger" id="reset">原岛重开</button></div>';
    const presets = $$("[data-quality]");
    function indicateQuality() {
      presets.forEach((btn, i) => {
        btn.classList.toggle("primary", view.quality === i);
        btn.setAttribute("aria-pressed", String(view.quality === i));
      });
    }
    presets.forEach(
      (btn, i) =>
        (btn.onclick = () => {
          view.setQuality(i);
          indicateQuality();
        }),
    );
    indicateQuality();
    $("#save").onclick = () => {
      save("manual");
      dialog.close();
    };
    $("#load").onclick = () => {
      try {
        const raw = localStorage.getItem(prefix + "manual");
        if (!raw) {
          dialog.close();
          toast("还没有手动存档");
          return;
        }
        const state = read(raw);
        if (confirm("使用手动存档覆盖当前进度？")) {
          replace(state);
          dialog.close();
          toast("已读取存档");
        }
      } catch {
        dialog.close();
        toast("存档不可读，当前进度未改变");
      }
    };
    $("#reset").onclick = () => {
      if (confirm("重置当前岛屿？手动存档将保留。")) {
        replace(fresh(s.seed, s.layout));
        dialog.close();
      }
    };
  }
  $$("[data-filter]").forEach(
    (b) =>
      (b.onclick = () => {
        $$("[data-filter]").forEach((o) =>
          o.classList.toggle("active", o === b),
        );
        $$("[data-recipe]").forEach(
          (o) =>
            (o.hidden =
              b.dataset.filter !== "0" &&
              o.dataset.recipe !== b.dataset.filter),
        );
      }),
  );
  dialog.showModal();
}
$$("[data-page]").forEach((b) => (b.onclick = () => page(b.dataset.page)));
dialog.addEventListener("close", () => {
  view.requestDraw();
  if ($(".heading b").textContent === "运输") {
    save("auto");
    hud();
  }
});
$("#close").onclick = () => dialog.close();
dialog.onclick = (e) => {
  const b = dialog.getBoundingClientRect();
  if (
    e.clientX < b.left ||
    e.clientX > b.right ||
    e.clientY < b.top ||
    e.clientY > b.bottom
  )
    dialog.close();
};
function setSpeed(n) {
  speed = n;
  if (n) lastSpeed = n;
  $$("[data-speed]").forEach((b) =>
    b.classList.toggle("active", +b.dataset.speed === speed),
  );
}
$$("[data-speed]").forEach(
  (b) => (b.onclick = () => setSpeed(+b.dataset.speed)),
);
let cameraUIFrame = 0;
function cameraUI() {
  cameraUIFrame = 0;
  labels();
  syncBeltPlan();
  $$(".profit").forEach((el) => el.remove());
}
function camera(fn, defer = false) {
  fn();
  if (defer) {
    if (!cameraUIFrame) cameraUIFrame = requestAnimationFrame(cameraUI);
  } else {
    if (cameraUIFrame) cancelAnimationFrame(cameraUIFrame);
    cameraUI();
  }
  hover = null;
}
$$("[data-zone]").forEach(
  (b) => (b.onclick = () => camera(() => view.region(b.dataset.zone))),
);
$("#home").onclick = () => camera(view.home);
$("#rotate").onclick = () => camera(() => view.spin(Math.PI / 4));
$("#plus").onclick = () => camera(() => view.zoom(0.8));
$("#minus").onclick = () => camera(() => view.zoom(1.25));
window.addEventListener("resize", () => {
  if (!selected && !dispatch) choose(tool);
  if (innerWidth < 680) $("#mission").classList.add("folded");
  labels();
});
window.addEventListener("keydown", (e) => {
  if (dialog.open || e.metaKey || e.ctrlKey || e.altKey) return;
  const k = e.key.toLowerCase();
  if (k === " ") {
    e.preventDefault();
    setSpeed(speed ? 0 : lastSpeed);
  }
  if (k === "escape") choose(-1);
  if (k === "r" && !dispatch) {
    if (selected) $("#redirect")?.click();
    else $("#turn")?.click();
  }
  if (k === "q" || k === "e") camera(() => view.spin(k === "q" ? -0.32 : 0.32));
  if (k === "m") camera(() => view.region("all"));
  if (k === "h") camera(view.home);
  if (k === "x") choose(names.length);
  if (/^[1-8]$/.test(k)) choose(+k - 1);
});
function tile(e, beltAnchor = false) {
  if (tool === 0) {
    for (const { el, x, z } of marks) {
      if (el.hidden) continue;
      const rect = el.getBoundingClientRect();
      if (
        e.clientX >= rect.left &&
        e.clientX <= rect.right &&
        e.clientY >= rect.top &&
        e.clientY <= rect.bottom
      )
        return [x, z];
    }
  }
  return view.pick(
    e.clientX,
    e.clientY,
    beltAnchor || tool === -1 || tool === names.length,
  );
}
function place(at, defer = false) {
  if (dispatch) {
    const id = key(...at),
      m = s.map[id];
    if (!m) return toast("请选择已建造的设备");
    if (dispatch.from === null) {
      if (m.k === 3) return toast("发货站只能收货");
      dispatch.from = id;
      selected = at;
      dispatchHint();
    } else {
      const error = g.route(dispatch.index, dispatch.from, id);
      if (error) return toast(error);
      choose(-1);
      view.requestDraw();
      toast("航线已启用 · 自动往返运输");
      save("auto");
    }
    return;
  }
  if (tool === -1) {
    selected = s.map[key(...at)] ? at : null;
    labels();
    if (!selected && g.region.land(...at) >= 0)
      toast(goods[g.region.land(...at)] + "矿床 · 选择采矿机开采");
    inspect();
  } else {
    const err = g.build(...at, tool, dir);
    if (err) toast(err);
    else if (!defer) refresh();
  }
}
let drag = null;
const pointers = new Map();
canvas.onpointerdown = (e) => {
  canvas.setPointerCapture(e.pointerId);
  if (e.pointerType === "touch" && !touchBuild) {
    touchBuild = true;
    if (tool === 1 && !dispatch) choose(tool);
  }
  pointers.set(e.pointerId, e);
  if (drag) {
    drag.pinch = true;
    return;
  }
  drag = {
    x: e.clientX,
    y: e.clientY,
    right: e.button !== 0,
    touch: e.pointerType === "touch",
    start: e.pointerType === "touch" ? null : tile(e),
    moved: false,
    pinch: pointers.size > 1,
  };
};
canvas.onpointermove = (e) => {
  if (!drag) {
    hover = tile(e);
    return;
  }
  if (!pointers.has(e.pointerId)) return;
  const prev = pointers.get(e.pointerId);
  pointers.set(e.pointerId, e);
  if (pointers.size > 1) {
    const other = [...pointers.values()].find((a) => a !== e);
    const dist = (a) =>
      Math.hypot(other.clientX - a.clientX, other.clientY - a.clientY);
    const current = dist(e),
      previous = dist(prev);
    if (current > 2 && previous > 2)
      camera(
        () =>
          view.zoom(
            previous / current,
            (other.clientX + e.clientX) / 2,
            (other.clientY + e.clientY) / 2,
          ),
        drag.touch,
      );
    return;
  }
  if (drag.pinch) return;
  let dx = e.clientX - drag.x,
    dy = e.clientY - drag.y;
  if (!drag.moved && Math.hypot(dx, dy) < (drag.touch ? 10 : 6)) return;
  drag.moved = true;
  if (drag.right) camera(() => view.spin(-dx * 0.008, dy * 0.007));
  else if (tool === 1 && !drag.touch) {
    const end = tile(e);
    if (key(...drag.start) === key(...end)) return;
    let [x, z] = drag.start;
    while (x !== end[0] || z !== end[1]) {
      const a = end[0] - x,
        b = end[1] - z;
      dir = Math.abs(a) > Math.abs(b) ? (a > 0 ? 0 : 2) : b > 0 ? 1 : 3;
      if (s.map[key(x, z)]?.k === 1 && drag.last === key(x, z))
        s.map[key(x, z)].d = dir;
      else if (!s.map[key(x, z)]) place([x, z], true);
      x += dirs[dir][0];
      z += dirs[dir][1];
      if (!s.map[key(x, z)]) {
        place([x, z], true);
        drag.last = key(x, z);
      }
    }
    drag.start = end;
    hover = end;
    view.previewBelt();
    view.sync(s, true);
    labels();
    hud();
  } else camera(() => view.move(dx, dy), drag.touch);
  drag.x = e.clientX;
  drag.y = e.clientY;
};
canvas.onpointerup = (e) => {
  if (!pointers.delete(e.pointerId) || !drag || pointers.size) return;
  if (
    !drag.moved &&
    !drag.pinch &&
    (!drag.touch || Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 10)
  ) {
    if (drag.right) choose(-1);
    else if (drag.touch && tool === 1 && !dispatch)
      registerBeltPoint(tile(e, true));
    else place(tile(e));
  } else if (tool === 1 && !drag.touch) choose(1);
  drag = null;
  hover = null;
};
function cancelPointer(e) {
  if (!pointers.delete(e.pointerId)) return;
  if (pointers.size && drag) drag.pinch = true;
  else drag = null;
  hover = null;
}
canvas.onpointercancel = cancelPointer;
canvas.onlostpointercapture = cancelPointer;
canvas.onpointerleave = () => (hover = null);
canvas.oncontextmenu = (e) => e.preventDefault();
canvas.onwheel = (e) => {
  e.preventDefault();
  camera(() => view.zoom(Math.exp(e.deltaY * 0.001), e.clientX, e.clientY));
};
const profits = $("#markers").getElementsByClassName("profit");
let last = performance.now();
function frame(now) {
  const dt = Math.min(2, (now - last) / 1000);
  last = now;
  if (!dialog.open && !document.hidden && speed) {
    clock += speed * dt;
    elapsed += speed * dt * 10;
    if (elapsed >= 1) {
      while (elapsed >= 1) {
        const count = total();
        const previousFleet = s.fleet.length;
        g.tick((m, amount) => {
          if (profits.length >= 8) return;
          const [x, y] = view.screen(m.x, m.z, 1.28);
          if (x < 0 || x > innerWidth || y < 0 || y > innerHeight) return;
          const tag = document.createElement("span");
          tag.className = "profit";
          tag.textContent = "+" + amount;
          tag.style.left = x + "px";
          tag.style.top = y + "px";
          $("#markers").append(tag);
          setTimeout(() => tag.remove(), 1150);
        });
        if (s.fleet.length > previousFleet)
          toast("新运力已入队 · 点击运输派单");
        const slot = s.t % shipments.length,
          sold = total() - count;
        rate += sold - shipments[slot];
        shipments[slot] = sold;
        elapsed--;
      }
      hud();
    }
  }
  view.draw(s, clock, tool, dir, hover, selected, elapsed);
  requestAnimationFrame(frame);
}
dock();
choose(-1);
refresh();
setInterval(() => save("auto"), 15000);
window.addEventListener("pagehide", () => save("auto"));
document.addEventListener("visibilitychange", () => {
  last = performance.now();
  if (document.hidden) save("auto");
});
requestAnimationFrame(frame);
