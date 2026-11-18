import { describe, expect, it } from 'vitest'
import { fixRedEye, healPatch } from './healMath'

function flat(W: number, H: number, rgb: [number, number, number]) {
  const px = new Uint8ClampedArray(W * H * 4)
  for (let i = 0; i < px.length; i += 4) {
    px[i] = rgb[0]
    px[i + 1] = rgb[1]
    px[i + 2] = rgb[2]
    px[i + 3] = 255
  }
  return px
}

function spot(px: Uint8ClampedArray, W: number, cx: number, cy: number, r: number, rgb: [number, number, number]) {
  const mask = new Uint8ClampedArray(px.length / 4)
  for (let i = 0; i < mask.length; i++) {
    if (Math.hypot((i % W) - cx, Math.floor(i / W) - cy) > r) continue
    mask[i] = 255
    px.set(rgb, i * 4)
  }
  return mask
}

describe('healPatch', () => {
  it('covers a dark spot with the colour around it', () => {
    const px = flat(120, 120, [200, 160, 140])
    const mask = spot(px, 120, 60, 60, 6, [20, 10, 10])
    expect(healPatch(px, 120, 120, mask)).toBe(true)
    const p = (60 * 120 + 60) * 4
    expect(Math.abs(px[p] - 200)).toBeLessThan(3)
    expect(Math.abs(px[p + 2] - 140)).toBeLessThan(3)
  })

  it('still fills the spot when there is no room for a source', () => {
    const px = flat(14, 14, [100, 110, 120])
    const mask = spot(px, 14, 7, 7, 4, [0, 0, 0])
    expect(healPatch(px, 14, 14, mask)).toBe(true)
    expect(Math.abs(px[(7 * 14 + 7) * 4 + 1] - 110)).toBeLessThan(3)
  })

  it('does nothing for an empty mask', () => {
    expect(healPatch(flat(8, 8, [1, 2, 3]), 8, 8, new Uint8ClampedArray(64))).toBe(false)
  })
})

describe('fixRedEye', () => {
  it('removes red from the pupil and leaves skin-free pixels alone', () => {
    const px = flat(40, 40, [90, 90, 90])
    spot(px, 40, 20, 20, 5, [220, 40, 40])
    expect(fixRedEye(px, 40, 40, 20, 20, 10)).toBeGreaterThan(0)
    const p = (20 * 40 + 20) * 4
    expect(px[p]).toBeLessThan(60)
    expect(px[0]).toBe(90)
  })

  it('reports when there is no red', () => {
    expect(fixRedEye(flat(20, 20, [80, 80, 80]), 20, 20, 10, 10, 8)).toBe(0)
  })
})
