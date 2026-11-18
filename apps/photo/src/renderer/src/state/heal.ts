import { alignToTiles, tilesInRect, type IRect, type Vec2 } from '@easystudio/core'
import { t } from '../ai/client'
import { activeRaster, alphaBounds, docToLayerPixels, strokeMask } from './ai'
import { composeBitmap, derivePatched, getBitmap, type StoredBitmap } from './bitmaps'
import { fixRedEye, healPatch } from './healMath'
import * as ops from './docOps'
import { commit, toast } from './store'

/** Quick retouching tool: free and instant, it needs no AI model. */

function applyPatch(layerId: string, bm: StoredBitmap, rect: IRect, data: ImageData, touched: IRect, label: string): void {
  const next = derivePatched(bm, rect, data, tilesInRect(touched, bm.width, bm.height))
  commit(label, (d) => ops.updateLayer(d, layerId, { bitmapId: next.id }))
}

/** Cover what was painted over (a pimple, a dust spot, a small wire…). */
export function healStroke(pts: Vec2[], size: number): void {
  const layer = activeRaster()
  if (!layer) return
  const bm = getBitmap(layer.bitmapId)!
  const W = bm.width
  const H = bm.height
  const stroke = strokeMask(layer, W, H, pts, size)
  const soft = new OffscreenCanvas(W, H)
  const sctx = soft.getContext('2d', { willReadFrequently: true })!
  sctx.filter = 'blur(1.5px)'
  sctx.drawImage(stroke, 0, 0)
  const b = alphaBounds(sctx.getImageData(0, 0, W, H).data, W, H)
  if (!b) return
  // Room around the spot for the area the texture is taken from.
  const margin = Math.ceil(Math.max(b.w, b.h) * 4 + 24)
  const rect = alignToTiles({ x: b.x - margin, y: b.y - margin, w: b.w + 2 * margin, h: b.h + 2 * margin }, W, H)!
  const data = composeBitmap(bm).getContext('2d', { willReadFrequently: true })!.getImageData(rect.x, rect.y, rect.w, rect.h)
  const md = sctx.getImageData(rect.x, rect.y, rect.w, rect.h).data
  const mask = new Uint8ClampedArray(rect.w * rect.h)
  for (let i = 0; i < mask.length; i++) mask[i] = md[i * 4 + 3]
  if (healPatch(data.data, rect.w, rect.h, mask)) applyPatch(layer.id, bm, rect, data, b, t('history.heal'))
}

/** Remove the red of a flash from the pupil under the circle. */
export function redEyeAt(p: Vec2, size: number): void {
  const layer = activeRaster()
  if (!layer) return
  const bm = getBitmap(layer.bitmapId)!
  const m = docToLayerPixels(layer, bm.width, bm.height)
  const c = m.transformPoint(new DOMPoint(p.x, p.y))
  const edge = m.transformPoint(new DOMPoint(p.x + size / 2, p.y))
  const radius = Math.max(2, Math.hypot(edge.x - c.x, edge.y - c.y))
  const box = { x: Math.floor(c.x - radius), y: Math.floor(c.y - radius), w: Math.ceil(radius * 2) + 1, h: Math.ceil(radius * 2) + 1 }
  const rect = alignToTiles(box, bm.width, bm.height)
  if (!rect) return
  const data = composeBitmap(bm).getContext('2d', { willReadFrequently: true })!.getImageData(rect.x, rect.y, rect.w, rect.h)
  if (fixRedEye(data.data, rect.w, rect.h, c.x - rect.x, c.y - rect.y, radius)) applyPatch(layer.id, bm, rect, data, box, t('history.redEye'))
  else toast(t('tool.noRedEye'), 'info', 4000)
}
