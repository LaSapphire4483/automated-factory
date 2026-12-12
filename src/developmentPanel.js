import {
  capacity,
  firstX,
  halfDepth,
  maxStage,
  milestones,
  plotArea,
  plotWidth,
  plotX,
  quote,
  sides,
  transportFactor,
} from "./development";
const num = (n) => n.toLocaleString("en-US");
const titles = {
  west: "西港",
  east: "东港",
  storage: "车间扩仓",
  logistics: "物流提速",
};
export function developmentPanel(el, g, focus, save, research = false) {
  const s = g.s,
    d = s.development;
  function buy(id) {
    const cost = quote(s, id);
    if (!cost) return "<small>已全部完成</small>";
    const canBuy =
      s.cash >= cost.cash &&
      s.xp >= cost.xp &&
      (sides.includes(id) || s.level === 3);
    return `<button class="primary" data-buy="${id}" ${canBuy ? "" : "disabled"}>${["fund", "patent"].includes(id) ? "赞助 " : ""}${sides.includes(id) ? "扩建" : cost.cash ? num(cost.cash) + " 金币" : num(cost.xp) + " 点"}</button>`;
  }
  function land() {
    const area = (d.west + d.east + 2) * plotArea;
    const used = Object.values(s.map).filter(
      (m) => Math.abs(m.x) >= firstX,
    ).length;
    const cost = quote(s, "west") || quote(s, "east");
    return `<div class="siteSummary">空闲厂区 <strong>${num(area - used)}</strong> / ${num(area)} 格</div>
   <p>每个港口免费开放一区。点击区号前往建厂，可在三座栈桥上铺带，也可以派机器人跨海送货。</p>
   ${sides
     .map((side) => {
       const sign = side === "west" ? -1 : 1;
       const n = d[side] + 1;
       return `<section class="port">
     <div class="row"><strong>${titles[side]} · ${plotWidth * n} × ${halfDepth * 2 + 1} 格</strong>${buy(side)}</div>
     <div class="jumps"><button data-jump="${sign * 18}" data-z="2">桥头</button>
     ${Array.from({ length: n }, (_, i) => `<button data-jump="${plotX(side, i)}">${side === "west" ? "W" : "E"}–0${i + 1}</button>`).join("")}</div>
    </section>`;
     })
     .join("")}
  ${cost ? `<p>下次扩建增加 <b>${num(plotArea)}</b> 格，需要 <b>${num(cost.cash)}</b> 金币和 <b>${num(cost.xp)}</b> 研究点。两港共用扩建价格，每侧可扩建两次。</p>` : "<p>两港已全部建成，可沿岸连续铺设 72 格产线。</p>"}`;
  }
  function projects() {
    const canSponsor = d.storage === maxStage || d.logistics === maxStage;
    const next = milestones.find((n) => n > d.stars);
    const honor = canSponsor
      ? `<div class="row"><div><b>港湾荣誉 ★ ${num(d.stars)}</b><br><small>${next ? "达到 " + next + " 星时增添一枚港区星徽" : "五枚港区星徽已集齐"}，可反复赞助，每次加 1 星。</small></div></div><div class="jumps">${d.storage === maxStage ? buy("fund") : ""}${d.logistics === maxStage ? buy("patent") : ""}</div>`
      : "";

    return `${s.level < 3 ? "<p>完成科技「全线提速」后开放长期研发。</p>" : ""}
   ${["storage", "logistics"]
     .map(
       (id) => `
   <div class="row"><div>${titles[id]} · ${d[id]} / ${maxStage}<br><small>${id === "storage" ? `每种原料可存 ${capacity(s)} 件，${d.storage === maxStage ? "可用金币赞助" : "升级加 1"}` : `带速与飞行速度 ×${transportFactor(s).toFixed(1)}，${d.logistics === maxStage ? "可用研究点赞助" : "每级加 0.1"}`}</small></div>${buy(id)}</div>`,
     )
     .join("")}
   ${honor}<form id="surplus"><fieldset ${s.level === 3 ? "" : "disabled"}>
   <label class="toggle"><input type="checkbox" id="autoInvest" ${d.auto ? "checked" : ""}> 自动投入结余</label>
   ${canSponsor ? `<label class="toggle"><input type="checkbox" id="sponsor" ${d.sponsor ? "checked" : ""}> 自动投入时，满级项目继续赞助</label>` : ""}
   <p>每次出货时，按可用余额分别升级扩仓和物流，包含已有积蓄。自动投入会保留下方余额，不会购买土地。</p>
   <div class="reserves">
   <label>保留金币<input id="keepCash" type="number" min="0" max="${Number.MAX_SAFE_INTEGER}" required value="${d.keepCash}"></label>
   <label>保留研究点<input id="keepXp" type="number" min="0" max="${Number.MAX_SAFE_INTEGER}" required value="${d.keepXp}"></label></div>
   <button class="primary" type="submit">保存设置</button>
   </fieldset></form>`;
  }
  const draft = new Map();
  function render() {
    for (const input of el.querySelectorAll("#surplus input"))
      draft.set(
        input.id,
        input.type === "checkbox" ? input.checked : input.value,
      );
    el.innerHTML = `<div class="devTabs"><button data-tab="land" aria-pressed="${!research}">海上厂区</button><button data-tab="research" aria-pressed="${research}">长期研发${d.auto ? " · 自动" : ""}</button></div>
   <div class="balances">${num(s.cash)} 金币　${num(s.xp)} 研究点</div>
   ${research ? projects() : land()}`;
    for (const btn of el.querySelectorAll("[data-tab]"))
      btn.onclick = () => {
        research = btn.dataset.tab === "research";
        render();
      };
    for (const btn of el.querySelectorAll("[data-jump]"))
      btn.onclick = () => focus(+btn.dataset.jump, Number(btn.dataset.z || 0));
    for (const btn of el.querySelectorAll("[data-buy]"))
      btn.onclick = () => {
        const id = btn.dataset.buy;
        if (g.purchase(id)) return;
        save();
        if (sides.includes(id))
          focus(
            plotX(id, d[id]),
            0,
            titles[id] + "扩建完成 · 新增 " + num(plotArea) + " 格",
          );
        else render();
      };
    const form = el.querySelector("form");
    for (const input of el.querySelectorAll("#surplus input")) {
      if (!draft.has(input.id)) continue;
      if (input.type === "checkbox") input.checked = draft.get(input.id);
      else input.value = draft.get(input.id);
    }
    if (form)
      form.onsubmit = (e) => {
        e.preventDefault();
        if (s.level !== 3) return;
        d.auto = form.querySelector("#autoInvest").checked;
        d.sponsor = form.querySelector("#sponsor")?.checked ?? false;
        d.keepCash = form.querySelector("#keepCash").valueAsNumber;
        d.keepXp = form.querySelector("#keepXp").valueAsNumber;
        save(d.auto ? "自动投入已开启" : "自动投入已关闭");
      };
  }
  render();
}
