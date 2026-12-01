export function createAuroraHop() {
  let position;
  let previousTarget;
  let start;
  let startedAt;
  let duration;
  let height;

  return (target, key, now, snap = false) => {
    if (snap || !position) {
      position = target;
      previousTarget = key;
      duration = 0;
      return position;
    }

    if (key !== previousTarget) {
      previousTarget = key;
      const distance = Math.hypot(target.x - position.x, target.y - position.y);
      start = position;
      startedAt = now;
      duration = Math.min(430, 210 + distance * 0.36);
      height = Math.min(58, 15 + distance * 0.16);
    }

    const u = duration ? Math.min(1, (now - startedAt) / duration) : 1;
    if (u === 1) {
      position = target;
      duration = 0;
    } else {
      const s = u * u * (3 - 2 * u);
      position = {
        x: start.x + (target.x - start.x) * s,
        y: start.y + (target.y - start.y) * s - Math.min(height, Math.max(0, start.y + (target.y - start.y) * s - 4)) * Math.sin(Math.PI * u),
        scale: start.scale + (target.scale - start.scale) * s,
        moving: true,
      };
    }
    return position;
  };
}
