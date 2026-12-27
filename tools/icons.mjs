// Crisp geometric balance-scale & allocation bars icon for Portfolio Rebalancer.
import { deflateSync, crc32 } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

function u32(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
}

function chunk(type, data) {
  const input = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([u32(data.length), input, u32(crc32(input))]);
}

function inRoundRect(x, y, cx, cy, hw, hh, r) {
  const dx = Math.max(Math.abs(x - cx) - (hw - r), 0);
  const dy = Math.max(Math.abs(y - cy) - (hh - r), 0);
  return dx * dx + dy * dy <= r * r;
}

function distToSegment(px, py, x1, y1, x2, y2) {
  const vx = x2 - x1;
  const vy = y2 - y1;
  const wx = px - x1;
  const wy = py - y1;
  const c1 = vx * wx + vy * wy;
  if (c1 <= 0) return Math.hypot(px - x1, py - y1);
  const c2 = vx * vx + vy * vy;
  if (c2 <= c1) return Math.hypot(px - x2, py - y2);
  const t = c1 / c2;
  return Math.hypot(px - (x1 + t * vx), py - (y1 + t * vy));
}

function sampleColor(u, v) {
  // Deep pine background (#235347) with calm allocation bars & balance beam (#f4f3ee & #c39a54)
  const bg = [0x23, 0x53, 0x47];
  const paper = [0xf4, 0xf3, 0xee];
  const sage = [0x98, 0xb8, 0xac];
  const gold = [0xd6, 0xb0, 0x6b];

  // Center balanced pivot triangle base
  const inBase = inRoundRect(u, v, 0.5, 0.77, 0.24, 0.032, 0.02);
  const inStem = inRoundRect(u, v, 0.5, 0.54, 0.028, 0.22, 0.015);
  // Top fulcrum ring
  const ringD = Math.hypot(u - 0.5, v - 0.30);
  const inRing = ringD <= 0.056 && ringD >= 0.022;
  const inDot = ringD < 0.022;
  // Slightly tilted->level beam (symbolizing equilibrium achieved)
  const beamDist = distToSegment(u, v, 0.20, 0.30, 0.80, 0.30);
  const inBeam = beamDist <= 0.024 && Math.abs(u - 0.5) >= 0.044;

  // Left pan: warm gold bar pair (representing stocks/growth)
  const leftBar1 = inRoundRect(u, v, 0.25, 0.54, 0.055, 0.11, 0.018);
  const leftBar2 = inRoundRect(u, v, 0.37, 0.59, 0.042, 0.06, 0.016);
  const leftCord = distToSegment(u, v, 0.25, 0.30, 0.25, 0.43) <= 0.012;
  // Right pan: crisp paper/sage bar (representing bonds/stability)
  const rightBar1 = inRoundRect(u, v, 0.63, 0.58, 0.042, 0.07, 0.016);
  const rightBar2 = inRoundRect(u, v, 0.75, 0.52, 0.055, 0.13, 0.018);
  const rightCord = distToSegment(u, v, 0.75, 0.30, 0.75, 0.39) <= 0.012;

  if (inDot) return gold;
  if (inRing || inBeam || inStem || inBase) return paper;
  if (leftCord || rightCord) return sage;
  if (leftBar1) return gold;
  if (leftBar2) return sage;
  if (rightBar1) return sage;
  if (rightBar2) return paper;
  return bg;
}

mkdirSync('icons', { recursive: true });
for (const n of [180, 192, 512]) {
  const data = Buffer.alloc((n * 3 + 1) * n);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      // 2x2 supersampling for crisp edges
      let r = 0, g = 0, b = 0;
      for (const oy of [0.25, 0.75]) {
        for (const ox of [0.25, 0.75]) {
          const [cr, cg, cb] = sampleColor((x + ox) / n, (y + oy) / n);
          r += cr; g += cg; b += cb;
        }
      }
      const idx = y * (n * 3 + 1) + 1 + x * 3;
      data[idx] = r >> 2;
      data[idx + 1] = g >> 2;
      data[idx + 2] = b >> 2;
    }
  }
  const png = Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([u32(n), u32(n), Buffer.from([8, 2, 0, 0, 0])])),
    chunk('IDAT', deflateSync(data)),
    chunk('IEND', Buffer.alloc(0))
  ]);
  writeFileSync('icons/app-' + n + '.png', png);
}
console.log('Generated icons/app-{180,192,512}.png');
