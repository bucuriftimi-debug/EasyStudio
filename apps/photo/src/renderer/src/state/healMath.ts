/**
 * Quick retouching, pure pixel maths (no AI, no canvas): `px` is straight RGBA, W×H.
 * - healPatch: covers a spot with the best matching skin / texture found nearby.
 * - fixRedEye: removes the red of a flash from a pupil.
 */

const smoothstep = (a: number, b: number, x: number) => {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return k * k * (3 - 2 * k)
}

/** 1 for every pixel closer than `r` (square distance) to a pixel with mask > 8. */
export function dilate(mask: Uint8ClampedArray, W: number, H: number, r: number): Uint8Array {
  const run = (read: (i: number) => boolean, write: (i: number) => void, n: number) => {
    let d = r + 1
    for (let i = 0; i < n; i++) {
      d = read(i) ? 0 : d + 1
      if (d <= r) write(i)
    }
    d = r + 1
    for (let i = n - 1; i >= 0; i--) {
      d = read(i) ? 0 : d + 1
      if (d <= r) write(i)
    }
  }
  const rows = new Uint8Array(W * H)
  for (let y = 0; y < H; y++)
    run(
      (x) => mask[y * W + x] > 8,
      (x) => (rows[y * W + x] = 1),
      W
    )
  const out = new Uint8Array(W * H)
  for (let x = 0; x < W; x++)
    run(
      (y) => rows[y * W + x] > 0,
      (y) => (out[y * W + x] = 1),
      H
    )
  return out
}

/**
 * Replace the pixels under `mask` (0…255, soft edges allowed). The source is the nearby area whose
 * surroundings look most like the surroundings of the spot; its brightness and colour are then
 * matched to the spot's. Returns false when the mask is empty.
 */
export function healPatch(px: Uint8ClampedArray, W: number, H: number, mask: Uint8ClampedArray): boolean {
  let x0 = W
  let y0 = H
  let x1 = -1
  let y1 = -1
  const hole: number[] = []
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++)
      if (mask[y * W + x] > 8) {
        hole.push(y * W + x)
        if (x < x0) x0 = x
        if (x > x1) x1 = x
        if (y < y0) y0 = y
        if (y > y1) y1 = y
      }
  if (!hole.length) return false
  const side = Math.max(x1 - x0, y1 - y0) + 1
  const r = Math.max(3, Math.round(side / 5))
  const grown = dilate(mask, W, H, r)
  const ring: number[] = []
  for (let i = 0; i < grown.length; i++) if (grown[i] && mask[i] <= 8) ring.push(i)
  if (!ring.length) return false

  const ringStep = Math.max(1, Math.floor(ring.length / 1500))
  const holeStep = Math.max(1, Math.floor(hole.length / 500))
  const reach = side + 2 * r
  let best: { dx: number; dy: number; score: number } | null = null
  for (const dist of [1.25, 1.7, 2.3]) {
    for (let a = 0; a < 16; a++) {
      const dx = Math.round(Math.cos((a * Math.PI) / 8) * reach * dist)
      const dy = Math.round(Math.sin((a * Math.PI) / 8) * reach * dist)
      if (x0 - r + dx < 0 || y0 - r + dy < 0 || x1 + r + dx >= W || y1 + r + dy >= H) continue
      const shift = dy * W + dx
      let overlaps = false
      for (let i = 0; i < hole.length && !overlaps; i += holeStep) overlaps = mask[hole[i] + shift] > 8
      if (overlaps) continue
      let score = 0
      for (let i = 0; i < ring.length; i += ringStep) {
        const p = ring[i] * 4
        const q = (ring[i] + shift) * 4
        for (let c = 0; c < 3; c++) score += (px[p + c] - px[q + c]) ** 2
      }
      score *= 1 + 0.08 * dist
      if (!best || score < best.score) best = { dx, dy, score }
    }
  }

  // Colour difference between the spot's surroundings and the source's.
  const shift = best ? best.dy * W + best.dx : 0
  const diff = [0, 0, 0]
  for (const i of ring) for (let c = 0; c < 3; c++) diff[c] += px[i * 4 + c] - (best ? px[(i + shift) * 4 + c] : 0)
  for (let c = 0; c < 3; c++) diff[c] /= ring.length

  for (let y = Math.max(0, y0 - 2); y <= Math.min(H - 1, y1 + 2); y++) {
    for (let x = Math.max(0, x0 - 2); x <= Math.min(W - 1, x1 + 2); x++) {
      const i = y * W + x
      const a = mask[i] / 255
      if (a <= 0) continue
      const p = i * 4
      const q = i + shift
      const inside = !!best && q >= 0 && q < W * H
      // No room for a source (tiny picture): the average colour around the spot.
      for (let c = 0; c < 3; c++) px[p + c] = px[p + c] * (1 - a) + ((inside ? px[q * 4 + c] : 0) + diff[c]) * a
    }
  }
  return true
}

/** Take the red out of the pupil around (cx, cy). Returns how many pixels changed. */
export function fixRedEye(px: Uint8ClampedArray, W: number, H: number, cx: number, cy: number, radius: number): number {
  let changed = 0
  const x0 = Math.max(0, Math.floor(cx - radius))
  const x1 = Math.min(W - 1, Math.ceil(cx + radius))
  const y0 = Math.max(0, Math.floor(cy - radius))
  const y1 = Math.min(H - 1, Math.ceil(cy + radius))
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const dist = Math.hypot(x - cx, y - cy) / radius
      if (dist > 1) continue
      const p = (y * W + x) * 4
      const r = px[p]
      const g = px[p + 1]
      const b = px[p + 2]
      const other = Math.max(g, b)
      const k = smoothstep(25, 60, r - other) * smoothstep(1.3, 1.7, r / (other + 1)) * (1 - smoothstep(0.75, 1, dist))
      if (k <= 0) continue
      px[p] = r + ((g + b) / 2 - r) * k
      px[p + 1] = g * (1 - 0.1 * k)
      px[p + 2] = b * (1 - 0.1 * k)
      changed++
    }
  }
  return changed
}
