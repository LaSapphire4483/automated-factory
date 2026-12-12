import { piers } from "./piers";
import { production } from "./production";
import { flights } from "./flights";
import { backdrop, moving } from "./backdrop";
import * as T from "three";
import { key, names, goods as products, bounds } from "./game";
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
  sun.shadow.mapSize.set(1536, 1536);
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
    antialias: false,
    alpha: true,
  });
  const scene = new T.Scene(),
    cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 650);
  const center = new T.Vector3();
  const ray = new T.Raycaster(),
    plane = new T.Plane(new T.Vector3(0, 1, 0), 0);
  let map = {};
  const goods = Array.from({ length: products.length }, (_, i) => cargo(i));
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
  sunlight.shadow.camera.layers.enable(2);
  let terrainRoot = group(scene);
  let { grid, show, animate, dispose, setDistant } = island(
    terrainRoot,
    regionMap.island,
  );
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

    ({ grid, show, animate, dispose, setDistant } = island(
      terrainRoot,
      next.island,
    ));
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
  let angle,
    pitch,
    span,
    width,
    height,
    project = true;
  let navigating = false,
    settle;
  function navigate() {
    navigating = true;
    clearTimeout(settle);
    settle = setTimeout(() => {
      navigating = false;
      project = true;
      renderer.shadowMap.needsUpdate = true;
      cache.invalidate();
    }, 150);
  }
  function update() {
    project = true;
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
      software ? 1 : Math.min(1.5, Math.max(1.15, devicePixelRatio)),
      2,
    ][quality];
    const limit = [1.1, 2.2, 4][quality] * 1e6;
    renderer.setDrawingBufferSize(
      width,
      height,
      Math.min(scale, Math.sqrt(limit / (width * height))),
    );
    const shadowSize = [1024, 1536, 2048][quality];
    const shadow = sunlight.shadow;
    if (shadow.mapSize.x !== shadowSize) {
      shadow.map?.dispose();
      shadow.map = null;
      shadow.mapSize.set(shadowSize, shadowSize);
      renderer.shadowMap.needsUpdate = true;
    }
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
      // A vertical machine can project several tiles back at a low pitch.
      // Only test the few cells below the ray, using shared picking models.
      const h = 1.8 / ray.ray.direction.y;
      const x1 = p.x + ray.ray.direction.x * h,
        z1 = p.z + ray.ray.direction.z * h;
      let nearest = Infinity,
        chosen;
      for (
        let u = Math.floor(Math.min(x1, p.x));
        u <= Math.ceil(Math.max(x1, p.x));
        u++
      )
        for (
          let v = Math.floor(Math.min(z1, p.z));
          v <= Math.ceil(Math.max(z1, p.z));
          v++
        ) {
          const m = map[key(u, v)];
          if (!m) continue;
          const obj = pickers[m.k];
          obj.position.set(u, 0, v);
          obj.rotation.y = (-m.d * Math.PI) / 2;
          obj.updateMatrixWorld(true);
          const first = ray.intersectObject(obj)[0];
          if (first && first.distance < nearest) {
            chosen = [u, v];
            nearest = first.distance;
          }
        }
      if (chosen) return chosen;
    }
    return [Math.round(p.x), Math.round(p.z)];
  }
  function screen(x, z, y = 0) {
    const v = new T.Vector3(x, y, z).project(cam);
    return [((v.x + 1) * width) / 2, ((1 - v.y) * height) / 2];
  }
  function move(dx, dy) {
    navigate();
    center
      .add(hit(0, 0).sub(hit(dx, dy)))
      .clamp(
        new T.Vector3(-regionMap.west, 0, -bounds),
        new T.Vector3(regionMap.east, 0, bounds),
      );
    update();
  }
  function zoom(n, x = width / 2, y = height / 2) {
    navigate();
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
    navigate();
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
  const pickers = machines.map((o) => o.clone());
  const factory = production(scene, machines, goods, vapour);
  let previousTime,
    previousTool,
    previousDir,
    previousCell,
    redraw = true;
  function sync(s, laying = false) {
    // Buildings can be deleted in place. Remember the old IDs separately.
    for (const id of occupied)
      if (!s.map[id]) {
        show(id, true);
        occupied.delete(id);
      }
    map = s.map;
    for (const id in map)
      if (!occupied.has(id)) {
        occupied.add(id);
        show(id, false);
      }
    factory.sync(map);
    project = true;
    if (!laying) renderer.shadowMap.needsUpdate = true;
    cache.invalidate();
  }
  const occupied = new Set();
  function draw(s, time, tool, dir, hover, selected, frac) {
    const at = hover || selected;
    const cell = at ? key(...at) : null;
    if (
      !redraw &&
      !project &&
      !cache.dirty &&
      time === previousTime &&
      previousTool === tool &&
      previousDir === dir &&
      cell === previousCell
    )
      return;
    previousTime = time;
    previousTool = tool;
    previousDir = dir;
    previousCell = cell;
    redraw = false;
    if (project) {
      const pixels = height / span;
      setDistant(navigating || pixels < 25 || quality === 0);
      factory.project(cam, map, navigating ? Math.min(pixels, 20) : pixels);
      project = false;
    }
    const building = tool >= 0;
    if (platforms.updateStars(s.development.stars) || grid.visible !== building)
      cache.invalidate();
    platforms.grid.visible = grid.visible = building;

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
    factory.animate(s, time, frac);
    drawFlights(s, time, frac);
    cache.draw(quality, navigating);
  }
  return {
    thumbnails,
    previewBelt() {
      navigate();
    },
    requestDraw() {
      redraw = true;
    },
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
