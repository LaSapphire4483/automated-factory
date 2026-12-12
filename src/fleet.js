// Position is measured in simulation ticks from the pickup point. A loaded
// carrier moves out, an empty one comes back. A recalled unit keeps its cargo.
export const aircraft = [19, 11];
export function carrier(kind) {
  return { kind, from: null, to: null, position: 0, cargo: null, delivered: 0 };
}
export function recall(unit) {
  unit.from = null;
  unit.to = null;
  unit.position = 0;
}
export function travelTime(unit, map) {
  const a = map[unit.from],
    b = map[unit.to];
  return (
    Math.ceil(
      (10 * Math.hypot(a.x - b.x, a.z - b.z)) / (unit.kind === 19 ? 6 : 4),
    ) + 4
  );
}
export function assign(s, index, from, to, compatible) {
  const unit = s.fleet[index];
  const a = s.map[from],
    b = s.map[to];
  if (!unit || unit.from !== null) return "请选择待命的运力";
  if (!a || a.k === 3) return "请选择有出料口的设备";
  if (!b || b.k === 0 || a === b) return "请选择另一台能收货的设备";
  if (unit.cargo !== null && !compatible(b, unit.cargo))
    return "目标无法接收机上保留的货物";
  if (a.out !== null && !compatible(b, a.out)) return "目标无法接收当前货物";
  unit.from = from;
  unit.to = to;
}
export function advance(s, accepts, receive, release, speed = 1) {
  for (const unit of s.fleet) {
    if (unit.from === null) continue;
    const a = s.map[unit.from],
      b = s.map[unit.to];
    if (unit.cargo === null) {
      if (unit.position > 0) {
        unit.position = Math.max(0, unit.position - speed);
        continue;
      }
      if (a.out === null || a.p < 1 || !accepts(b, a.out)) continue;
      unit.cargo = a.out;
      release(a);
    } else {
      const end = travelTime(unit, s.map);
      unit.position = Math.min(end, unit.position + speed);
      if (unit.position === end && accepts(b, unit.cargo)) {
        receive(b, unit.cargo, b.d);
        unit.cargo = null;
        unit.delivered++;
      }
    }
  }
}
export function validateFleet(s) {
  if (s.fleet === undefined && s.reserve === undefined) {
    s.fleet = [carrier(19)];
    s.reserve = [];
  }
  if (
    !Array.isArray(s.reserve) ||
    new Set(s.reserve).size !== s.reserve.length ||
    !s.reserve.every((k) => aircraft.includes(k)) ||
    !Array.isArray(s.fleet) ||
    !s.fleet.length
  )
    throw Error("机队数据错误");
  const remaining = {
    11: s.made[11] - s.sold[11],
    19: s.made[19] - s.sold[19] + 1,
  };
  const valid = (n) => Number.isSafeInteger(n) && n >= 0;
  for (const u of s.fleet) {
    if (
      !aircraft.includes(u.kind) ||
      --remaining[u.kind] < 0 ||
      !Number.isFinite(u.position) ||
      u.position < 0 ||
      !valid(u.delivered) ||
      (u.cargo !== null && (!valid(u.cargo) || u.cargo >= s.made.length))
    )
      throw Error("运输设备数据错误");
    if (u.from === null && u.to === null && u.position === 0) continue;
    if (
      typeof u.from !== "string" ||
      typeof u.to !== "string" ||
      !Object.hasOwn(s.map, u.from) ||
      !Object.hasOwn(s.map, u.to) ||
      u.from === u.to ||
      s.map[u.from].k === 3 ||
      s.map[u.to].k === 0 ||
      u.position > travelTime(u, s.map)
    )
      throw Error("运输路线数据错误");
  }
}
