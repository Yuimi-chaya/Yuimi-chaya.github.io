export type FridgeMotion = {
  x: number; y: number; vx: number; vy: number;
  angle: number; angularVelocity: number;
  width: number; height: number; mass: number;
  active: boolean; dragging: boolean;
  material: { density: number; bounce: number; friction: number; halfWidth: number; halfHeight: number; rest: number };
};

export type MotionPoint = { x: number; y: number; time: number };

export function trackThrow(points: MotionPoint[], x: number, y: number, time: number) {
  const last = points.at(-1);
  if (last && time <= last.time) points.pop();
  points.push({ x, y, time });
  while (points.length > 2 && time - points[1].time >= 72) points.shift();
  const first = points[0];
  const duration = Math.max(12, time - first.time);
  const dx = x - first.x, dy = y - first.y;
  const speed = Math.hypot(dx, dy) * 1000 / duration;
  const gain = speed < 42 ? 0 : Math.min(1, 1850 / speed) * 1000 / duration;
  return { vx: dx * gain, vy: dy * gain };
}

export function releaseThrow(body: FridgeMotion, idleMs: number, reduced: boolean) {
  const carry = reduced ? 0 : Math.max(0, Math.min(1, (100 - idleMs) / 76));
  body.vx *= carry;
  body.vy *= carry;
  body.angularVelocity = Math.max(-3.6, Math.min(3.6, body.vx * .0024));
}

function collide(a: FridgeMotion, b: FridgeMotion) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const ox = a.width * a.material.halfWidth + b.width * b.material.halfWidth - Math.abs(dx);
  const oy = a.height * a.material.halfHeight + b.height * b.material.halfHeight - Math.abs(dy);
  if (ox <= 0 || oy <= 0) return;
  const wa = a.dragging ? 0 : 1 / a.mass;
  const wb = b.dragging ? 0 : 1 / b.mass;
  if (!wa && !wb) return;
  const nx = ox < oy ? (dx < 0 ? -1 : 1) : 0;
  const ny = nx ? 0 : (dy < 0 ? -1 : 1);
  const correction = Math.max(0, Math.min(ox, oy) - .15) / (wa + wb);
  a.x -= nx * correction * wa;
  a.y -= ny * correction * wa;
  b.x += nx * correction * wb;
  b.y += ny * correction * wb;
  const closing = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
  if (closing <= 0) return;
  const bounce = closing > 75 ? (a.material.bounce + b.material.bounce) * .5 : 0;
  const impulse = closing * (1 + bounce) / (wa + wb);
  a.vx -= nx * impulse * wa;
  a.vy -= ny * impulse * wa;
  b.vx += nx * impulse * wb;
  b.vy += ny * impulse * wb;
  if (closing > 80) {
    const spin = (nx * dy - ny * dx) * .00006 * impulse;
    a.angularVelocity += spin * wa;
    b.angularVelocity += spin * wb;
  }
}

export const fridgeStep = 1 / 120;

export function advanceFridge(bodies: FridgeMotion[], width: number, floor: number) {
  const dt = fridgeStep;
  for (const b of bodies) {
    if (!b.active || b.dragging) continue;
    b.vy = (b.vy + 1680 * dt) * .999;
    b.vx *= .997;
    b.angularVelocity *= .992;
    b.angle += b.angularVelocity * dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
  }

  // Resolve the walls after each contact pass so piles cannot push through the shelf.
  for (let pass = 0; pass < 4; pass++) {
    for (let i = 0; i < bodies.length; i++) {
      if (!bodies[i].active) continue;
      for (let j = i + 1; j < bodies.length; j++) {
        if (bodies[j].active) collide(bodies[i], bodies[j]);
      }
    }
    for (const b of bodies) {
      if (!b.active || b.dragging) continue;
      const m = b.material;
      const side = b.width * m.halfWidth;
      const halfHeight = b.height * m.halfHeight;
      const base = floor - halfHeight;
      if (b.x < side || b.x > width - side) {
        b.x = Math.max(side, Math.min(width - side, b.x));
        if ((b.x === side && b.vx < 0) || (b.x > side && b.vx > 0)) {
          b.vx *= -(.25 + m.bounce);
          b.angularVelocity = b.vx * .002;
        }
      }
      if (b.y < halfHeight && b.vy < 0) {
        b.y = halfHeight;
        b.vy *= -.35;
      }
      if (b.y >= base) {
        b.y = base;
        if (b.vy > 85) {
          b.vy *= -m.bounce;
          b.vx *= .84;
          b.angularVelocity = b.angularVelocity * .54 + b.vx * .0016;
        } else if (b.vy >= 0) {
          b.vy = 0;
        }
      }
    }
  }
  // Propagate rest from the shelf up through a stack. A slow body in free flight
  // still needs gravity, even when its vertical velocity is zero at the apex.
  const settled = new Set<FridgeMotion>();
  for (let pass = 0; pass < bodies.length; pass++) {
    const before = settled.size;
    for (const b of bodies) {
      if (!b.active || b.dragging || settled.has(b) || Math.abs(b.vy) > 45) continue;
      const foot = b.y + b.height * b.material.halfHeight;
      let support = floor;
      for (const lower of settled) {
        if (lower.y <= b.y || Math.abs(lower.x - b.x) >=
          lower.width * lower.material.halfWidth + b.width * b.material.halfWidth - .5) continue;
        support = Math.min(support, lower.y - lower.height * lower.material.halfHeight);
      }
      if (Math.abs(foot - support) > 1.5) continue;
      b.y = support - b.height * b.material.halfHeight;
      b.vy = 0;
      settled.add(b);
    }
    if (before === settled.size) break;
  }
  let moving = false;
  for (const b of bodies) {
    if (!b.active || b.dragging) continue;
    const m = b.material;
    const grounded = settled.has(b);
    if (grounded) {
      b.vx *= Math.exp(-m.friction * dt);
      if (Math.abs(b.vx) < 3) b.vx = 0;
    }
    const target = m.rest + Math.max(-.28, Math.min(.28, b.vx * .0004));
    const error = Math.atan2(Math.sin(target - b.angle), Math.cos(target - b.angle));
    b.angularVelocity += (error * (grounded ? 105 : 9) - b.angularVelocity * (grounded ? 15 : 1.7)) * dt;
    if (!grounded || b.vx || Math.abs(error) > .003 || Math.abs(b.angularVelocity) > .008) moving = true;
  }
  return moving;
}
