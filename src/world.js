import { piers } from "./piers";
import { transportFactor } from "./development";
import { footprintShadow } from "./finish";
import { flights } from "./flights";
import { backdrop, moving } from "./backdrop";
import * as T from "three";
import { dirs, key, names, recipe, goods as products, bounds } from "./game";
import { group, part, machine, cargo, arrow } from "./models";
import { island } from "./island";
function lights(scene) {
  scene.add(new T.HemisphereLight(0xc0dcff, 0xffe1c2, 1.52));
  const sun = new T.DirectionalLight(0xffedd1, 2.34);
  sun.position.set(-24, 36, -18);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    left: -36,
    right: 36,
    top: 36,
    bottom: -36,
    near: 1,
    far: 100,
  });
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.00035;
  sun.shadow.normalBias = 0.025;
  sun.shadow.radius = 2.1;
  scene.add(sun, sun.target);
  const fill = new T.DirectionalLight(0xd8ebff, 0.84);
  fill.position.set(4, 3, 5);
  scene.add(fill);
  scene.children.filter((o) => o.isLight).forEach((o) => o.layers.enableAll());
  return sun;
}
export function world(canvas, regionMap) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
  });
  const scene = new T.Scene(),
    cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 650);
  const center = new T.Vector3();
  const ray = new T.Raycaster(),
    plane = new T.Plane(new T.Vector3(0, 1, 0), 0);
  const models = new Map(),
    goods = Array.from({ length: products.length }, (_, i) => cargo(i));
  const drawFlights = flights(scene, goods);
  const machines = Array.from({ length: names.length }, (_, i) => machine(i).g);
  const thumbnails = [];
  const studio = new T.Scene();
  lights(studio);
  renderer.setSize(168, 144, false);
  machines.concat(goods).forEach((o, i) => {
    studio.add(o);
    const scale = i >= names.length ? 0.32 : i === 1 || i === 6 ? 0.91 : 1.03;
    const h = i >= names.length ? 0 : i === 1 || i === 6 ? 0.13 : 0.55;
    cam.position.set(4, 3.4 + h, 5);
    cam.lookAt(0, h, 0);
    Object.assign(cam, {
      left: -scale,
      right: scale,
      top: scale * 0.86,
      bottom: -scale * 0.86,
    });
    cam.updateProjectionMatrix();
    renderer.render(studio, cam);
    thumbnails.push(canvas.toDataURL());
    studio.remove(o);
  });
  renderer.shadowMap.enabled = true;
  const gl = renderer.getContext();
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  const software =
    info &&
    /swiftshader|llvmpipe|software/i.test(
      gl.getParameter(info.UNMASKED_RENDERER_WEBGL),
    );
  renderer.shadowMap.type = T.PCFShadowMap;
  const cache = backdrop(renderer, scene, cam);
  renderer.shadowMap.autoUpdate = false;
  const sunlight = lights(scene);
  let terrainRoot = group(scene);
  let { grid, show, animate, dispose } = island(terrainRoot, regionMap.island);
  let platforms = piers(scene, regionMap);
  function switchIsland(next) {
    const same =
      next.seed === regionMap.seed && next.layout === regionMap.layout;
    if (same && regionMap.west === next.west && regionMap.east === next.east)
      return;
    platforms.dispose();
    platforms = piers(scene, next);
    regionMap = next;
    renderer.shadowMap.needsUpdate = true;
    cache.invalidate();
    if (same) return;
    sync({ map: {} });
    dispose();
    scene.remove(terrainRoot);
    terrainRoot.traverse((o) => {
      if (o.isInstancedMesh) {
        o.dispose();
        o.material.dispose();
      } else if (o.material?.isMeshBasicMaterial) o.material.dispose();
    });
    terrainRoot = group(scene);

    ({ grid, show, animate, dispose } = island(terrainRoot, next.island));
    home();
  }
  const cursor = group(scene);
  const square = part(cursor, 0xffffff, 0, 0.022, 0, 0.99, 0.038, 0.99);
  square.material = new T.MeshBasicMaterial({
    transparent: true,
    opacity: 0.57,
  });
  const indicator = group(cursor);
  arrow(indicator, 0.04, 0.64, 0xffffff);
  const ghost = machines.map((o) => {
    const clone = o.clone();
    const mat = new T.MeshStandardMaterial({
      transparent: true,
      opacity: 0.43,
      depthWrite: false,
    });
    clone.traverse((a) => {
      if (a.isMesh) {
        a.material = mat;
        a.castShadow = false;
      }
    });
    indicator.add(clone);
    clone.userData.paint = mat;
    return clone;
  });
  moving(cursor);
  let angle, pitch, span, width, height;
  function update() {
    cache.invalidate();
    const shadowX = Math.round(center.x / 24) * 24;
    if (sunlight.target.position.x !== shadowX) {
      sunlight.position.x = shadowX - 24;
      sunlight.target.position.x = shadowX;
      renderer.shadowMap.needsUpdate = true;
    }
    const w = (span * width) / height;
    Object.assign(cam, {
      left: -w / 2,
      right: w / 2,
      top: span / 2,
      bottom: -span / 2,
    });
    cam.position
      .set(
        Math.sin(angle) * Math.cos(pitch),
        Math.sin(pitch),
        Math.cos(angle) * Math.cos(pitch),
      )
      .multiplyScalar(290)
      .add(center);
    cam.lookAt(center);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
  }
  function home() {
    angle = 0.51;
    pitch = 0.79;
    span = width < 700 ? 18 : Math.max(13, (21 * height) / width);
    if (regionMap.layout >= 4) {
      span = width < 700 ? 19 : Math.max(16, (26 * height) / width);
      center.set(width < 700 ? -9 : -7, 0, 0.58);
    } else center.set(0, 0, 0.58);
    update();
  }
  function focus(x, z) {
    angle = 0.51;
    pitch = 0.79;
    span = width < 700 ? 16 : 13;
    center.set(x, 0, z + 0.58);
    update();
  }
  function region(zone) {
    if (zone === "all") {
      const landscape = width > height;
      angle = landscape ? 0 : Math.PI / 2;
      pitch = 1.02;
      const length = regionMap.east + regionMap.west + 12;
      span = landscape
        ? Math.max(75, (length * height) / width)
        : Math.max(length * 1.2, (66 * height) / width);
      center.set(
        (regionMap.east - regionMap.west) / 2 + Math.sin(angle) * span * 0.06,
        0,
        Math.cos(angle) * span * 0.06,
      );
      update();
    } else {
      home();
      if (regionMap.layout >= 4) {
        center.set(0, 0, zone === "north" ? -14 : 14);
        span = Math.max(20, (38 * height) / width);
      } else center.z += zone === "north" ? -11 : 11;
      update();
    }
  }
  let quality = 1;
  try {
    const saved = localStorage.getItem("sunnybay-quality");
    if (["0", "1", "2"].includes(saved)) quality = Number(saved);
  } catch {}
  function setQuality(value) {
    quality = value;
    try {
      localStorage.setItem("sunnybay-quality", String(value));
    } catch {}
    resize();
  }
  function resize() {
    width = innerWidth;
    height = innerHeight;
    const scale = [
      1,
      software ? 1 : Math.min(1.8, Math.max(1.25, devicePixelRatio)),
      2,
    ][quality];
    const limit = [1.5, 3.3, 5.4][quality] * 1e6;
    renderer.setPixelRatio(
      Math.min(scale, Math.sqrt(limit / (width * height))),
    );
    renderer.setSize(width, height, false);
    if (!span) home();
    else update();
  }
  resize();
  window.addEventListener("resize", resize);
  function hit(x, y) {
    ray.setFromCamera({ x: (x / width) * 2 - 1, y: 1 - (y / height) * 2 }, cam);
    return ray.ray.intersectPlane(plane, new T.Vector3());
  }
  function pick(x, y, building = false) {
    const p = hit(x, y);
    if (building) {
      const hitModel = ray.intersectObjects(
        [...models.values()].map((v) => v.g),
      )[0];
      if (hitModel) {
        let g = hitModel.object;
        while (g.parent !== scene) g = g.parent;
        return [g.position.x, g.position.z];
      }
    }
    return [Math.round(p.x), Math.round(p.z)];
  }
  function screen(x, z, y = 0) {
    const v = new T.Vector3(x, y, z).project(cam);
    return [((v.x + 1) * width) / 2, ((1 - v.y) * height) / 2];
  }
  function move(dx, dy) {
    center
      .add(hit(0, 0).sub(hit(dx, dy)))
      .clamp(
        new T.Vector3(-regionMap.west, 0, -bounds),
        new T.Vector3(regionMap.east, 0, bounds),
      );
    update();
  }
  function zoom(n, x = width / 2, y = height / 2) {
    const old = hit(x, y);
    span = T.MathUtils.clamp(
      span * n,
      5,
      Math.max(
        110,
        1.3 *
          (regionMap.west + regionMap.east + 12) *
          Math.min(1, height / width),
        (66 * height) / width,
      ),
    );
    update();
    center
      .add(old.sub(hit(x, y)))
      .clamp(
        new T.Vector3(-regionMap.west, 0, -bounds),
        new T.Vector3(regionMap.east, 0, bounds),
      );
    update();
  }
  function spin(x, y = 0) {
    angle += x;
    pitch = T.MathUtils.clamp(pitch + y, 0.39, 1.46);
    update();
  }
  const mist = document.createElement("canvas");
  mist.width = mist.height = 64;
  const ctx = mist.getContext("2d");
  const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 31);
  gradient.addColorStop(0, "#ffffffb8");
  gradient.addColorStop(0.5, "#ffffff60");
  gradient.addColorStop(1, "#ffffff00");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 64, 64);
  const vapour = new T.SpriteMaterial({
    map: new T.CanvasTexture(mist),
    depthWrite: false,
    opacity: 0.69,
  });
  function sync(s) {
    for (const [id, { g, m, load }] of models)
      if (m !== s.map[id]) {
        scene.remove(g, load);
        show(id, true);
        models.delete(id);
      }
    for (const [id, m] of Object.entries(s.map)) {
      if (!models.has(id)) {
        const model = machine(m.k);
        model.g.add(footprintShadow(m.k));
        moving(model.rotor);
        if (m.k === 2) {
          model.steam = group(model.g, -0.18, 1.28, 0);
          for (let i = 0; i < 8; i++) {
            const puff = new T.Sprite(vapour);
            model.steam.add(puff);
          }
          moving(model.steam);
        }
        model.g.position.set(m.x, 0, m.z);
        scene.add(model.g);
        show(id, false);
        models.set(id, { ...model, m, load: group(scene) });
      }
      const model = models.get(id).g;
      model.rotation.y = (-m.d * Math.PI) / 2;
      // Reopen side rails on bends and merges when adjacent outputs change.
      if (m.k === 1)
        for (const side of [-1, 1]) {
          const d = (m.d + side + 4) % 4;
          const [dx, dz] = dirs[d];
          const source = s.map[key(m.x + dx, m.z + dz)];
          const open =
            !!source &&
            source.k !== 3 &&
            (source.k === 6 ? source.d !== d : source.d === (d + 2) % 4);
          model.getObjectByName("link" + side).visible = open;
          model.getObjectByName("rail" + side).visible = !open;
        }
    }
    renderer.shadowMap.needsUpdate = true;
    cache.invalidate();
  }
  function draw(s, time, tool, dir, hover, selected, frac) {
    const building = tool >= 0;
    if (platforms.updateStars(s.development.stars) || grid.visible !== building)
      cache.invalidate();
    platforms.grid.visible = grid.visible = building;
    const at = hover || selected;
    cursor.visible = !!at;
    if (at) {
      const [x, z] = at,
        r = regionMap.land(x, z),
        b = s.map[key(x, z)];
      cursor.position.set(x, 0, z);
      const valid =
        tool === names.length ? !!b : !b && r !== -2 && (tool !== 0 || r >= 0);
      square.material.color.set(
        tool < 0
          ? 0xffffff
          : valid && tool !== names.length
            ? 0x7effea
            : 0xff4d40,
      );
      indicator.visible = tool >= 0 && tool < names.length && !b && r !== -2;
      indicator.rotation.y = (-dir * Math.PI) / 2;
      ghost.forEach((g, i) => {
        g.visible = i === tool;
        g.userData.paint.color.set(valid ? 0x4bffce : 0xff6347);
      });
    }
    animate(time);
    for (const { m, rotor, load, steam } of models.values()) {
      if (steam) {
        steam.visible = !!recipe(m) && m.out === null;
        steam.children.forEach((p, i) => {
          const f = (time * 0.73 + i * 0.125) % 1;
          p.position.set(
            0.37 * f * f,
            0.05 + 0.86 * f,
            (i % 2 ? 0.18 : -0.18) + 0.058 * Math.sin(7 * f + i),
          );
          p.scale.setScalar((0.28 + 0.36 * f) * Math.sin(Math.PI * f));
        });
      }
      if ((m.k === 0 || (m.k === 7 && recipe(m))) && m.out === null)
        rotor.rotation.y = time * 4;
      if ((m.k === 4 || m.k === 5) && recipe(m) && m.out === null)
        rotor.position.y = -0.13 * (1 - Math.cos(m.p * 6.28));
      load.visible = m.out !== null;
      if (load.visible) {
        if (load.userData.type !== m.out) {
          load.clear();
          load.add(goods[m.out].clone());
          moving(load);
          load.userData.type = m.out;
        }
        const belt = m.k === 1 || m.k === 6;
        const t =
          Math.min(
            1,
            m.p + (frac * transportFactor(s) * (s.level === 3 ? 1.5 : 1)) / 8,
          ) - 0.5;
        const [a, b] = dirs[(t < 0 ? m.from : null) ?? m.d];
        load.position.set(
          m.x + (belt ? t : 0.46) * a,
          belt ? 0.4 : 0.34,
          m.z + (belt ? t : 0.46) * b,
        );
        load.rotation.y = time;
      }
    }
    drawFlights(s, time, frac);
    cache.draw(quality);
  }
  return {
    thumbnails,
    setQuality,
    get quality() {
      return quality;
    },
    switchIsland,
    pick,
    screen,
    move,
    zoom,
    spin,
    home,
    focus,
    region,
    sync,
    draw,
    get angle() {
      return angle;
    },
  };
}
