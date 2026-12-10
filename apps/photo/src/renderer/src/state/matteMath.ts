/**
 * Refining a cut-out (pure maths, no canvas). The AI mask is good but soft around hair and fur;
 * a guided filter lets the photo's own edges sharpen it, then the edge can be moved in or out.
 */

/** Mean of every (2r+1)² window, edges handled by counting only the pixels inside. */
function boxMean(src: Float32Array, W: number, H: number, r: number): Float32Array {
  const S = new Float64Array((W + 1) * (H + 1))
  for (let y = 0; y < H; y++) {
    let row = 0
    for (let x = 0; x < W; x++) {
      row += src[y * W + x]
      S[(y + 1) * (W + 1) + x + 1] = S[y * (W + 1) + x + 1] + row
    }
  }
  const out = new Float32Array(W * H)
  for (let y = 0; y < H; y++) {
    const y0 = Math.max(0, y - r)
    const y1 = Math.min(H, y + r + 1)
    for (let x = 0; x < W; x++) {
      const x0 = Math.max(0, x - r)
      const x1 = Math.min(W, x + r + 1)
      const sum = S[y1 * (W + 1) + x1] - S[y0 * (W + 1) + x1] - S[y1 * (W + 1) + x0] + S[y0 * (W + 1) + x0]
      out[y * W + x] = sum / ((x1 - x0) * (y1 - y0))
    }
  }
  return out
}

/** Guided filter (He et al.): `p` smoothed so that its edges follow the edges of `I`. */
export function guidedFilter(I: Float32Array, p: Float32Array, W: number, H: number, r: number, eps: number): Float32Array {
  const n = W * H
  const II = new Float32Array(n)
  const Ip = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    II[i] = I[i] * I[i]
    Ip[i] = I[i] * p[i]
  }
  const mI = boxMean(I, W, H, r)
  const mp = boxMean(p, W, H, r)
  const mII = boxMean(II, W, H, r)
  const mIp = boxMean(Ip, W, H, r)
  const a = new Float32Array(n)
  const b = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    a[i] = (mIp[i] - mI[i] * mp[i]) / (mII[i] - mI[i] * mI[i] + eps)
    b[i] = mp[i] - a[i] * mI[i]
  }
  const ma = boxMean(a, W, H, r)
  const mb = boxMean(b, W, H, r)
  const q = new Float32Array(n)
  for (let i = 0; i < n; i++) q[i] = ma[i] * I[i] + mb[i]
  return q
}

export interface RefineOptions {
  /** Follow the photo's edges (hair, fur). */
  smart: boolean
  /** -100 (shrink the cut-out) … 100 (grow it). */
  shift: number
}

/** New alpha (0…255) from the mask's alpha and the photo's brightness (both W×H, 0…255). */
export function refineMatte(alpha: Uint8ClampedArray, gray: Uint8ClampedArray, W: number, H: number, o: RefineOptions): Uint8ClampedArray {
  const n = W * H
  let q: Float32Array = new Float32Array(n)
  for (let i = 0; i < n; i++) q[i] = alpha[i] / 255
  if (o.smart) {
    const I = new Float32Array(n)
    for (let i = 0; i < n; i++) I[i] = gray[i] / 255
    q = guidedFilter(I, q, W, H, Math.max(2, Math.round(Math.min(W, H) / 160)), 1e-4)
  }
  const s = (-o.shift / 100) * 0.35
  const out = new Uint8ClampedArray(n)
  for (let i = 0; i < n; i++) {
    const v = o.shift ? (q[i] - 0.5 - s) * 1.5 + 0.5 : q[i]
    out[i] = Math.round(Math.min(1, Math.max(0, v)) * 255)
  }
  return out
}
