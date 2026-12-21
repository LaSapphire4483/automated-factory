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

export function beltPlanError(path, state, land, cost) {
  if (!path) return "路线太长，请分段铺设";
  const seen = new Set();
  for (const { x, z } of path) {
    const id = x + "," + z;
    if (seen.has(id)) return "路线不能绕回同一格";
    seen.add(id);
    if (land(x, z) === -2) return "路线经过水域";
    if (state.map[id]) return "路线经过已有设备";
  }
  if (state.cash < path.length * cost) return "资金不足";
  return "";
}
