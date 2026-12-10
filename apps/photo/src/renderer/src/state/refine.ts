import { t } from '../ai/client'
import { activeRaster, alphaCanvas } from './ai'
import { addBitmap, composeBitmap, getBitmap } from './bitmaps'
import * as ops from './docOps'
import { refineMatte } from './matteMath'
import { commit, setBusy, toast } from './store'

/** Biggest side the refinement works at (it is applied to the mask at its own size). */
const WORK = 2048

export interface RefineEdgeOptions {
  smart: boolean
  /** -100 … 100 */
  shift: number
  /** 0 … 100: soft edge */
  soft: number
}

/** Improve the edge of a cut-out (the active layer's mask): hair, fur, a halo, a hard edge. */
export async function refineEdges(o: RefineEdgeOptions): Promise<boolean> {
  const layer = activeRaster()
  if (!layer) return false
  if (!layer.mask) {
    toast(t('refine.needMask'), 'info', 6000)
    return false
  }
  const maskBm = getBitmap(layer.mask.bitmapId)!
  const picBm = getBitmap(layer.bitmapId)!
  setBusy(t('refine.working'))
  await new Promise((r) => setTimeout(r, 30))
  try {
    const k = Math.min(1, WORK / Math.max(maskBm.width, maskBm.height))
    const W = Math.max(1, Math.round(maskBm.width * k))
    const H = Math.max(1, Math.round(maskBm.height * k))
    const read = (src: OffscreenCanvas) => {
      const c = new OffscreenCanvas(W, H)
      const ctx = c.getContext('2d', { willReadFrequently: true })!
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(src, 0, 0, W, H)
      return ctx.getImageData(0, 0, W, H).data
    }
    const m = read(composeBitmap(maskBm))
    const p = read(composeBitmap(picBm))
    const alpha = new Uint8ClampedArray(W * H)
    const gray = new Uint8ClampedArray(W * H)
    for (let i = 0; i < W * H; i++) {
      alpha[i] = m[i * 4 + 3]
      gray[i] = 0.299 * p[i * 4] + 0.587 * p[i * 4 + 1] + 0.114 * p[i * 4 + 2]
    }
    const refined = alphaCanvas(refineMatte(alpha, gray, W, H, o), W, H)
    const out = new OffscreenCanvas(maskBm.width, maskBm.height)
    const ctx = out.getContext('2d')!
    ctx.imageSmoothingQuality = 'high'
    if (o.soft > 0) ctx.filter = `blur(${((o.soft / 100) * Math.min(maskBm.width, maskBm.height)) / 150}px)`
    ctx.drawImage(refined, 0, 0, maskBm.width, maskBm.height)
    const next = addBitmap(out)
    commit(t('history.refine'), (d) => ops.setMask(d, layer.id, { bitmapId: next.id, enabled: true }))
    toast(t('refine.done'), 'success', 4000)
    return true
  } catch (e) {
    console.error(e)
    toast(t('ai.failed', { msg: (e as Error).message }), 'error', 6000)
    return false
  } finally {
    setBusy(null)
  }
}
