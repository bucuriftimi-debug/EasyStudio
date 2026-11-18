import { uid } from '@easystudio/core'
import { ai, aiReady, prepareModels, setProgress, t } from '../ai/client'
import { maxImageSize } from '../gpuHost'
import type { PickedFile } from '../platform'
import { alphaCanvas, fail } from './ai'
import { addBitmap, composeBitmap, decodeImage, getBitmap, type StoredBitmap } from './bitmaps'
import * as ops from './docOps'
import { aiAllowed, aiUsed } from './pro'
import { commit, getDoc, toast, useEditor } from './store'
import type { Layer, PhotoDoc, RasterLayer } from './types'

/**
 * "Change background": cuts the subject out (if it is not cut out yet) and puts a new background,
 * and optionally a shadow and an outline, on normal layers under it. Applying it again replaces
 * those layers, so trying several backgrounds does not pile them up.
 */

export type BackdropKind = 'none' | 'color' | 'gradient' | 'blur' | 'image'

export interface BackdropOptions {
  kind: BackdropKind
  color: string
  color2: string
  /** 1…100 */
  blur: number
  image: PickedFile | null
  shadow: boolean
  outline: boolean
  outlineColor: string
}

const PREFIX = 'backdrop-'
const isBackdrop = (l: Layer) => l.id.startsWith(PREFIX)

/** The picture to work on: the active layer, or the cut-out when a background layer is active. */
function subjectLayer(doc: PhotoDoc): RasterLayer | null {
  const act = ops.activeLayer(doc)
  if (act?.type === 'raster' && !isBackdrop(act)) return act
  const rasters = doc.layers.filter((l): l is RasterLayer => l.type === 'raster' && !isBackdrop(l))
  return rasters.find((l) => l.mask?.enabled) ?? rasters[rasters.length - 1] ?? null
}

const docCanvas = (doc: PhotoDoc) => {
  const c = new OffscreenCanvas(doc.width, doc.height)
  const ctx = c.getContext('2d', { willReadFrequently: true })!
  ctx.imageSmoothingQuality = 'high'
  return { c, ctx }
}

/** The layer's picture, kept (`destination-in`) or removed (`destination-out`) by its mask. */
function masked(bm: StoredBitmap, mask: StoredBitmap, op: GlobalCompositeOperation): OffscreenCanvas {
  const c = composeBitmap(bm)
  const ctx = c.getContext('2d')!
  ctx.globalCompositeOperation = op
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(composeBitmap(mask), 0, 0, bm.width, bm.height)
  return c
}

function drawOnDoc(ctx: OffscreenCanvasRenderingContext2D, l: Layer, src: OffscreenCanvas): void {
  const tr = l.transform
  ctx.save()
  ctx.setTransform(new DOMMatrix().translate(tr.cx, tr.cy).rotate(tr.rot).scale(tr.sx, tr.sy).translate(-l.width / 2, -l.height / 2).scale(l.width / src.width, l.height / src.height))
  ctx.drawImage(src, 0, 0)
  ctx.restore()
}

/**
 * The original background, blurred. Only background pixels are blurred and the result is
 * re-normalised (reading un-premultiplied colours), so the subject leaves no dark halo.
 */
function blurredBackground(doc: PhotoDoc, l: Layer, backgroundOnly: OffscreenCanvas, amount: number): OffscreenCanvas {
  const flat = docCanvas(doc)
  drawOnDoc(flat.ctx, l, backgroundOnly)
  const { c, ctx } = docCanvas(doc)
  ctx.filter = `blur(${Math.max(2, (amount / 100) * (Math.min(doc.width, doc.height) / 12))}px)`
  ctx.drawImage(flat.c, 0, 0)
  const img = ctx.getImageData(0, 0, doc.width, doc.height)
  const d = img.data
  const mean = [0, 0, 0]
  let n = 0
  for (let i = 0; i < d.length; i += 4 * 5)
    if (d[i + 3] > 32) {
      for (let k = 0; k < 3; k++) mean[k] += d[i + k]
      n++
    }
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 8) for (let k = 0; k < 3; k++) d[i + k] = n ? mean[k] / n : 128
    d[i + 3] = 255
  }
  ctx.filter = 'none'
  ctx.putImageData(img, 0, 0)
  return c
}

async function coverImage(doc: PhotoDoc, f: PickedFile): Promise<OffscreenCanvas> {
  const img = await decodeImage(new Blob([(await f.read()) as BlobPart]), maxImageSize())
  const { c, ctx } = docCanvas(doc)
  const k = Math.max(doc.width / img.width, doc.height / img.height)
  ctx.drawImage(img, (doc.width - img.width * k) / 2, (doc.height - img.height * k) / 2, img.width * k, img.height * k)
  img.close()
  return c
}

function silhouette(doc: PhotoDoc, subject: OffscreenCanvas, color: string): OffscreenCanvas {
  const { c, ctx } = docCanvas(doc)
  ctx.drawImage(subject, 0, 0)
  ctx.globalCompositeOperation = 'source-in'
  ctx.fillStyle = color
  ctx.fillRect(0, 0, doc.width, doc.height)
  return c
}

function backdropLayer(doc: PhotoDoc, c: OffscreenCanvas, name: string, opacity = 100): Layer {
  const bm = addBitmap(c)
  return { ...ops.createLayer(bm.id, doc.width, doc.height, name), id: PREFIX + uid('ly'), opacity }
}

export async function changeBackground(o: BackdropOptions): Promise<boolean> {
  const doc = getDoc()
  const layer = doc && subjectLayer(doc)
  if (!doc || !layer) {
    toast(t('ai.needPicture'), 'error', 4500)
    return false
  }
  const bm = getBitmap(layer.bitmapId)!
  const needsCut = !layer.mask?.enabled
  if (needsCut && !aiAllowed(t('bg.title'))) return false
  try {
    let mask = needsCut ? null : getBitmap(layer.mask!.bitmapId)!
    if (!mask) {
      const urls = await prepareModels(['matte'])
      if (!urls) return false
      setProgress(t('ai.removingBg'))
      await aiReady()
      const { alpha, w, h } = await ai.matte(urls.matte, await createImageBitmap(composeBitmap(bm)))
      mask = addBitmap(alphaCanvas(alpha, w, h))
    }
    setProgress(t('bg.working'))
    const made: Layer[] = []
    const name = t('layers.background')
    if (o.kind === 'color' || o.kind === 'gradient') {
      const { c, ctx } = docCanvas(doc)
      if (o.kind === 'color') ctx.fillStyle = o.color
      else {
        const g = ctx.createLinearGradient(0, 0, 0, doc.height)
        g.addColorStop(0, o.color)
        g.addColorStop(1, o.color2)
        ctx.fillStyle = g
      }
      ctx.fillRect(0, 0, doc.width, doc.height)
      made.push(backdropLayer(doc, c, name))
    } else if (o.kind === 'blur') {
      made.push(backdropLayer(doc, blurredBackground(doc, layer, masked(bm, mask, 'destination-out'), o.blur), name))
    } else if (o.kind === 'image' && o.image) {
      made.push(backdropLayer(doc, await coverImage(doc, o.image), name))
    }
    if (o.shadow || o.outline) {
      const cut = docCanvas(doc)
      drawOnDoc(cut.ctx, layer, masked(bm, mask, 'destination-in'))
      const unit = Math.min(doc.width, doc.height)
      if (o.shadow) {
        const { c, ctx } = docCanvas(doc)
        ctx.filter = `blur(${unit / 70}px)`
        ctx.drawImage(silhouette(doc, cut.c, '#000000'), 0, unit / 90)
        made.push(backdropLayer(doc, c, t('bg.shadow'), 45))
      }
      if (o.outline) {
        const { c, ctx } = docCanvas(doc)
        const shape = silhouette(doc, cut.c, o.outlineColor)
        const r = Math.max(2, unit / 110)
        for (let a = 0; a < 24; a++) ctx.drawImage(shape, Math.cos((a * Math.PI) / 12) * r, Math.sin((a * Math.PI) / 12) * r)
        made.push(backdropLayer(doc, c, t('bg.outline')))
      }
    }
    const maskId = mask.id
    commit(t('history.background'), (d) => {
      const nd = ops.setMask({ ...d, layers: d.layers.filter((l) => !isBackdrop(l)) }, layer.id, { bitmapId: maskId, enabled: true })
      const layers = [...nd.layers]
      layers.splice(layers.findIndex((l) => l.id === layer.id), 0, ...made)
      return { ...nd, layers, activeLayerId: layer.id }
    })
    useEditor.setState({ editMask: false })
    if (needsCut) aiUsed()
    return true
  } catch (e) {
    fail(e)
    return false
  } finally {
    setProgress(null)
  }
}
