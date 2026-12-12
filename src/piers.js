import * as T from "three";
import { part, group, batch, navy, snow, gold, teal } from "./models";
import {
  starsShown,
  firstX,
  plotWidth,
  halfDepth,
  bridges,
  sides,
} from "./development";

// Four metres of salt-weathered concrete. The stamped joints are aligned
// to pairs of cells, with a separate fine grid only visible in build mode.
function concrete() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext("2d");
  let seed = 431;
  const noise = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296;
  for (let x = 0; x < 512; x += 256)
    for (let y = 0; y < 512; y += 256) {
      ctx.fillStyle = "#95a7a7";
      ctx.fillRect(x, y, 256, 256);
      ctx.fillStyle = "#eff4ea";
      ctx.fillRect(x + 2, y + 2, 254, 254);
      ctx.fillStyle = ["#c8d6d6", "#cedbda", "#c9d6d5", "#c6d4d5"][
        x / 256 + 2 * (y / 256)
      ];
      ctx.fillRect(x + 4, y + 4, 252, 252);
      for (const u of [13, 244])
        for (const v of [13, 244]) {
          ctx.fillStyle = "#98aaad";
          ctx.beginPath();
          ctx.arc(x + u, y + v, 3, 0, Math.PI * 2);
          ctx.fill();
        }
    }
  for (let i = 0; i < 54000; i++) {
    ctx.fillStyle = noise() < 0.5 ? "#3955660d" : "#ffffff21";
    ctx.fillRect(noise() * 512, noise() * 512, 1 + noise() * 3, 1 + noise());
  }
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}
export function piers(scene, region) {
  const root = group(scene),
    frame = group(root),
    grid = group(root),
    depth = halfDepth * 2 + 1;
  const awards = [];
  // Star insignia below each plot number. All stamps of one tier share a
  // material and switch together, without rebuilding the pier or the island.
  const emblem = document.createElement("canvas");
  emblem.width = emblem.height = 128;
  const brush = emblem.getContext("2d");
  brush.fillStyle = "#ffcd49";
  brush.strokeStyle = "#b8751b";
  brush.lineJoin = "round";
  brush.lineWidth = 7;
  for (let n = 0; n < 10; n++) {
    const r = n % 2 ? 26 : 57,
      a = (n * Math.PI) / 5;
    brush.lineTo(64 + Math.sin(a) * r, 64 - Math.cos(a) * r);
  }
  brush.closePath();
  brush.fill();
  brush.stroke();
  const mark = new T.CanvasTexture(emblem);
  mark.colorSpace = T.SRGBColorSpace;
  const stamp = new T.MeshBasicMaterial({
    map: mark,
    transparent: true,
    depthWrite: false,
  });
  const stone = concrete();
  const floor = new T.MeshStandardMaterial({ map: stone, roughness: 0.88 });
  function panel(w, h, x, z, material, y = 0) {
    const geom = new T.PlaneGeometry(w, h).rotateX(-Math.PI / 2);
    if (material === floor) {
      const uv = geom.attributes.uv;
      for (let i = 0; i < uv.count; i++)
        uv.setXY(i, (uv.getX(i) * w) / 4, (uv.getY(i) * h) / 4);
    }
    const mesh = new T.Mesh(geom, material);
    mesh.position.set(x, y, z);
    mesh.receiveShadow = true;
    root.add(mesh);
    return mesh;
  }
  function lines(x, z, w, h) {
    for (let i = 0; i <= w; i++)
      part(grid, 0x68b7ba, x - w / 2 + i, 0.012, z, 0.023, 0.008, h);
    for (let i = 0; i <= h; i++)
      part(grid, 0x68b7ba, x, 0.012, z - h / 2 + i, w, 0.008, 0.023);
  }
  for (const side of sides) {
    const sign = side === "east" ? 1 : -1;
    const accent = sign > 0 ? 0x3489cb : teal;
    const edge = region[side],
      w = edge - firstX + 1,
      cx = (sign * (edge + firstX)) / 2;
    part(frame, navy, cx, -0.38, 0, w, 0.66, depth);
    panel(w, depth, cx, 0, floor);
    lines(cx, 0, w, depth);
    // Stencilled plot identifiers always sit flush below the conveyor feet.
    for (let n = 0; n < w / plotWidth; n++) {
      const x = sign * (firstX - 0.5 + plotWidth * (n + 0.5));
      const tag = document.createElement("canvas");
      tag.width = 512;
      tag.height = 160;
      const c = tag.getContext("2d");
      c.fillStyle = sign > 0 ? "#2476a8" : "#127c74";
      c.font = "900 116px sans-serif";
      c.textAlign = "center";
      c.fillText((sign > 0 ? "E" : "W") + " – 0" + (n + 1), 256, 122);
      for (const u of [0, 493]) c.fillRect(u, 21, 19, 116);
      const tex = new T.CanvasTexture(tag);
      tex.colorSpace = T.SRGBColorSpace;
      const mat = new T.MeshBasicMaterial({
        map: tex,
        transparent: true,
        opacity: 0.31,
        depthWrite: false,
      });
      for (const z of [-18, 0, 18]) {
        panel(4.8, 1.5, x, z, mat, 0.004);
        awards.push(
          [0, -1, 1, -2, 2].map((i) =>
            panel(0.68, 0.68, x + 0.8 * i, z + 1.15, stamp, 0.004),
          ),
        );
      }
    }
    function trim(x, z, along, length) {
      const strip = (color, y, thick, wide) =>
        part(
          frame,
          color,
          x,
          y,
          z,
          along ? length : wide,
          thick,
          along ? wide : length,
        );
      strip(accent, -0.13, 0.28, 0.18);
      strip(snow, 0.026, 0.055, 0.13);
      for (let i = 0.5; i < length; i += 2) {
        const u = x + (along ? i - length / 2 : 0),
          v = z + (along ? 0 : i - length / 2);
        part(frame, navy, u, -0.14, v, 0.23, 0.5, 0.23, "soft");
        part(frame, gold, u, 0.115, v, 0.21, 0.09, 0.21, "soft");
      }
    }
    for (const k of [-1, 1]) trim(cx, k * (halfDepth + 0.55), true, w);
    trim(sign * (edge + 0.55), 0, false, depth);
    let start = -halfDepth;
    for (const [lo, hi] of bridges) {
      trim(sign * (firstX - 0.55), (start + lo - 1) / 2, false, lo - start);
      start = hi + 1;
      for (let z = lo; z <= hi; z++) {
        let i = firstX;
        while (
          region.island.land(sign * (i - 1), z) === -2 &&
          region.land(sign * (i - 1), z) !== -2
        )
          i--;
        const x = (sign * (firstX + i - 1)) / 2,
          width = firstX - i;
        part(frame, 0x8ca4b2, x, -0.22, z, width, 0.44, 1);
        lines(x, z, width, 1);
        if (z === lo || z === hi) {
          const v = z + (z === lo ? -0.43 : 0.43);
          part(frame, snow, x, 0.006, v, width, 0.01, 0.085);
          for (let j = i; j < firstX; j++)
            part(frame, gold, sign * j, 0.015, v, 0.55, 0.022, 0.09);
        }
      }
    }
    trim(
      sign * (firstX - 0.55),
      (start + halfDepth) / 2,
      false,
      halfDepth + 1 - start,
    );
  }
  batch(frame);
  batch(grid);
  let last = -1;
  return {
    grid,
    updateStars(n) {
      if (n === last) return false;
      last = n;
      const count = starsShown(n);
      for (const strip of awards)
        strip.forEach((mesh, i) => (mesh.visible = i < count));
      return true;
    },
    dispose() {
      scene.remove(root);
      const materials = new Set();
      root.traverse((o) => {
        if (o.isInstancedMesh) o.dispose();
        else if (o.isMesh) o.geometry.dispose();
        if (o.material) materials.add(o.material);
      });
      for (const mat of materials) {
        mat.map?.dispose();
        mat.dispose();
      }
    },
  };
}
