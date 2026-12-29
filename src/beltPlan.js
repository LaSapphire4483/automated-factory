export const maxBeltTiles = 64;

export function beltPlan(points, verticalFirst = false) {
  if (!points.length) return [];
  const path = [{ x: points[0][0], z: points[0][1], d: 0 }];
  for (const [tx, tz] of points.slice(1)) {
    let { x, z } = path.at(-1);
    while (x !== tx || z !== tz) {
      if (path.length === maxBeltTiles) return null;
      const d =
        (verticalFirst && z !== tz) || x === tx
          ? z < tz
            ? 1
            : 3
          : x < tx
            ? 0
            : 2;
      path.at(-1).d = d;
      x += d === 0 ? 1 : d === 2 ? -1 : 0;
      z += d === 1 ? 1 : d === 3 ? -1 : 0;
      path.push({ x, z, d });
    }
  }
  return path;
}

// Occupied cells are allowed only as explicit endpoints, never as an
// intermediate shortcut. Plan first, then build/redirect on confirmation.
export function beltPlanDetails(path, state, land, cost) {
  const result = {
    tiles: [],
    source: null,
    target: null,
    redirect: null,
    error: "",
  };
  const reject = (error) => ({ ...result, error });
  if (!path) return reject("路线太长，请分段铺设");
  const seen = new Set();
  for (const [i, cell] of path.entries()) {
    const { x, z, d } = cell;
    const id = x + "," + z;
    if (seen.has(id)) return reject("路线不能绕回同一格");
    seen.add(id);
    if (land(x, z) === -2) return reject("路线经过水域");
    const m = state.map[id];
    if (!m) {
      result.tiles.push(cell);
    } else if (i === 0) {
      result.source = m;
      if (path.length === 1) continue;
      if (m.k === 1) {
        if (m.d !== d) result.redirect = { machine: m, d };
      } else if (m.k === 3 || (m.k === 6 ? d === (m.d + 2) % 4 : m.d !== d)) {
        return reject("请从设备的出货方向开始");
      }
    } else if (i === path.length - 1) {
      if (m.k === 0) return reject("采矿机不能作为接货终点");
      result.target = m;
    } else {
      return reject("路线经过已有设备");
    }
  }
  if (state.cash < result.tiles.length * cost) return reject("资金不足");
  return result;
}

export function beltPlanError(path, state, land, cost) {
  return beltPlanDetails(path, state, land, cost).error;
}
