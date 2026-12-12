import { factoryRegion } from "./development";
import { bounds, maxSeed, ores, oreColors, randomSeed } from "./terrain";

import { goods } from "./game";

export function mapPicker(container, current, onStart) {
  container.innerHTML = `
 <div class="row">当前地图 <span id="currentSeed"></span></div>
 <div id="preview"></div>
 <div class="legend">${ores.map((i) => `<span style="--dot:${oreColors[i]}">${goods[i]}</span>`).join("")}<b id="area"></b></div>
 <label for="seed">地图种子</label>
 <div class="seedTools">
  <input id="seed" inputmode="numeric" maxlength="9" autocomplete="off">
  <button id="shuffle">随机</button><button id="classic">经典岛</button>
 </div>
 <p>岛两侧各有一片 24 × 43 格海上厂区。开新局会替换自动存档，手动存档保留。</p>
 <button class="primary" id="startIsland">在这座岛开始</button>`;
  const find = (id) => container.querySelector("#" + id);
  const input = find("seed");
  find("currentSeed").textContent =
    current === 0 ? "经典岛 · 0" : String(current);
  function preview() {
    const valid =
      /^\d{1,9}$/.test(input.value) && Number(input.value) <= maxSeed;
    find("startIsland").disabled = !valid;
    if (!valid) {
      find("area").textContent = "请输入 1 至 9 位数字";
      return;
    }
    const map = factoryRegion(Number(input.value));
    // The long axis matches the landscape overview camera.
    const seams = Object.fromEntries(ores.map((type) => [type, ""]));
    let deck = "",
      sand = "",
      grass = "",
      n = 0;
    for (let z = -bounds; z <= bounds; z++)
      for (let x = -map.west; x <= map.east; x++) {
        if (map.land(x, z) === -2) continue;
        n++;
        const type = map.island.land(x, z);
        if (type === -2) {
          deck += `M${x - 0.51} ${z - 0.51}h1.02v1.02h-1.02Z`;
          continue;
        }
        if (type >= 0)
          seams[type] += `M${x - 0.51} ${z - 0.51}h1.02v1.02h-1.02Z`;

        sand += "M" + (x - 0.8) + " " + (z - 0.8) + "h1.6v1.6h-1.6Z";
        grass += "M" + (x - 0.51) + " " + (z - 0.51) + "h1.02v1.02h-1.02Z";
      }
    const dots = ores
      .map(
        (t) =>
          `<path stroke="white" stroke-width=".32" d="${seams[t]}"/><path fill="${oreColors[t]}" d="${seams[t]}"/>`,
      )
      .join("");
    find("preview").innerHTML =
      '<svg role="img" aria-label="岛屿与矿床预览" viewBox="-46 -31 92 62"><path fill="#d6e5e5" d="' +
      deck +
      '"/><path fill="#ffe5ac" d="' +
      sand +
      '"/><path fill="#9ed963" d="' +
      grass +
      '"/>' +
      dots +
      "</svg>";
    find("area").textContent = n + " 格可建";
  }
  function select(seed) {
    input.value = String(seed);
    preview();
  }
  input.oninput = preview;
  find("shuffle").onclick = () => select(randomSeed());
  find("classic").onclick = () => select(0);
  find("startIsland").onclick = () => {
    if (
      confirm("用种子 " + input.value + " 开始新工厂？当前自动存档会被替换。")
    )
      onStart(Number(input.value));
  };
  select(randomSeed());
}
