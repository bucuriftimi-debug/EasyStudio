import { describe, expect, it } from 'vitest'
import { curveSamples, curveValue, toEffectParams } from '@easystudio/gpu'
import { shouldSuggestPro } from '@easystudio/license'

describe('curves', () => {
  it('a straight line changes nothing', () => {
    expect(curveSamples([[0, 0], [1, 1]])).toBeNull()
  })
  it('passes through its points and never overshoots', () => {
    const pts: [number, number][] = [[0, 0], [0.25, 0.4], [0.5, 0.5], [1, 1]]
    expect(curveValue(pts, 0.25)).toBeCloseTo(0.4)
    for (let x = 0; x <= 1; x += 0.01) {
      const y = curveValue(pts, x)
      expect(y).toBeGreaterThanOrEqual(0)
      expect(y).toBeLessThanOrEqual(1)
    }
    expect(curveSamples(pts)).toHaveLength(17)
  })
  it('reaches the shader only when used', () => {
    expect(toEffectParams({}).curve).toBeNull()
    expect(toEffectParams({}, null, 100, { hsl: new Array(24).fill(0) }).hsl).toBeNull()
    expect(toEffectParams({}, null, 100, { hsl: [50, ...new Array(23).fill(0)] }).hsl![0]).toBe(0.5)
  })
})

describe('Pro reminder', () => {
  const DAY = 86400000
  it('only every third export, at most every five days, six times, never for Pro', () => {
    const now = 100 * DAY
    expect(shouldSuggestPro(3, { at: 0, count: 0 }, now)).toBe(true)
    expect(shouldSuggestPro(4, { at: 0, count: 0 }, now)).toBe(false)
    expect(shouldSuggestPro(6, { at: now - 2 * DAY, count: 1 }, now)).toBe(false)
    expect(shouldSuggestPro(6, { at: 0, count: 6 }, now)).toBe(false)
    expect(shouldSuggestPro(3, { at: 0, count: 0 }, now, true)).toBe(false)
  })
})
