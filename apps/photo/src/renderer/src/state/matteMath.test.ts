import { describe, expect, it } from 'vitest'
import { guidedFilter, refineMatte } from './matteMath'

describe('guidedFilter', () => {
  it('leaves a mask that already follows the photo unchanged', () => {
    const W = 20
    const I = new Float32Array(W * W).map((_, i) => (i % W < 10 ? 0 : 1))
    const q = guidedFilter(I, I.slice(), W, W, 2, 1e-4)
    expect(Math.abs(q[5 * W + 2])).toBeLessThan(0.01)
    expect(Math.abs(q[5 * W + 17] - 1)).toBeLessThan(0.01)
  })

  it('pulls a blurry mask edge onto the photo edge', () => {
    const W = 40
    const I = new Float32Array(W * W).map((_, i) => (i % W < 20 ? 0 : 1))
    // The mask ramps over 12 px around the edge.
    const p = new Float32Array(W * W).map((_, i) => Math.min(1, Math.max(0, ((i % W) - 14) / 12)))
    const q = guidedFilter(I, p, W, W, 3, 1e-4)
    expect(q[10 * W + 17]).toBeLessThan(p[10 * W + 17])
    expect(q[10 * W + 22]).toBeGreaterThan(p[10 * W + 22])
  })
})

describe('refineMatte', () => {
  it('grows or shrinks the cut-out', () => {
    const alpha = new Uint8ClampedArray([0, 64, 128, 192, 255])
    const gray = new Uint8ClampedArray(5)
    const grow = refineMatte(alpha, gray, 5, 1, { smart: false, shift: 100 })
    const shrink = refineMatte(alpha, gray, 5, 1, { smart: false, shift: -100 })
    expect(grow[2]).toBeGreaterThan(128)
    expect(shrink[2]).toBeLessThan(128)
    expect(refineMatte(alpha, gray, 5, 1, { smart: false, shift: 0 })[2]).toBe(128)
  })
})
