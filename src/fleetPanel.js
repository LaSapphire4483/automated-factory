import { transportFactor } from "./development.js";
import { aircraft, recall, travelTime } from "./fleet";
import { names, goods } from "./game";

export function fleetPanel(article, g, img, start, focus) {
  const { s } = g;
  const icon = (k) => img(names.length + k);
  const point = (id) => names[s.map[id].k] + " (" + id + ")";
  function card(u, i) {
    const idle = u.from === null;
    const status = idle
      ? "待命"
      : u.cargo !== null
        ? u.position === travelTime(u, s.map)
          ? "等待卸货"
          : "运送中"
        : u.position
          ? "返程中"
          : "等待取货";
    return `<section class="flight">
   <div class="crew">${icon(u.kind)}<div><b>${goods[u.kind]} #${i + 1}</b><small>${status} · 已送 ${u.delivered} 件${u.cargo === null ? "" : " · 携带" + goods[u.cargo]}</small></div>
   ${idle ? `<button class="primary" data-send="${i}">派单</button>` : `<button data-recall="${i}">召回</button>`}</div>
   ${idle ? "" : `<div class="legs"><button data-stop="${u.from}">${point(u.from)}</button> → <button data-stop="${u.to}">${point(u.to)}</button></div>`}
   </section>`;
  }
  function render() {
    article.innerHTML = `<p>选「派单」，再依次点取货和收货设备。每趟搬一件，自动往返。召回后保留货物。</p>
   <div class="fleetHead">机队 · ${s.fleet.filter((u) => u.from === null).length} 台待命<label><input id="showRoutes" type="checkbox" ${s.showRoutes === false ? "" : "checked"}>显示航线</label></div>
   ${s.fleet.map(card).join("")}
   <div class="fleetHead">从组装厂补充运力</div>
   <p>选择留用，下一台成品将入队，不再出售。每次留用一台。</p>
   ${aircraft.map((k) => `<div class="crew stock">${icon(k)}<div><b>${goods[k]}</b><small>${(k === 19 ? "控制器 + 相机" : "相机 + 电机") + " · " + Number(((k === 19 ? 6 : 4) * transportFactor(s)).toFixed(1)) + " 格/秒"}</small></div><button data-reserve="${k}" class="${s.reserve.includes(k) ? "reserved" : ""}">${s.reserve.includes(k) ? "取消留用" : "留用一台"}</button></div>`).join("")}`;
    article.querySelector("#showRoutes").onchange = (e) =>
      (s.showRoutes = e.target.checked);
    for (const b of article.querySelectorAll("[data-send]"))
      b.onclick = () => start(+b.dataset.send);
    for (const b of article.querySelectorAll("[data-stop]"))
      b.onclick = () => focus(s.map[b.dataset.stop]);
    for (const b of article.querySelectorAll("[data-recall]"))
      b.onclick = () => {
        recall(s.fleet[+b.dataset.recall]);
        render();
      };
    for (const b of article.querySelectorAll("[data-reserve]"))
      b.onclick = () => {
        g.reserve(+b.dataset.reserve);
        render();
      };
  }
  render();
}
