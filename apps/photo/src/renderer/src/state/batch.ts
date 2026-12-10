import i18next from 'i18next'
import { allHistoryStates, IMAGE_FORMATS, scaleToLongEdge, type ImageFormat } from '@easystudio/core'
import { ai, aiReady } from '../ai/client'
import { autoEnhance, Renderer } from '@easystudio/gpu'
import { buildScene, maxImageSize, uploadBitmap } from '../gpuHost'
import { baseName, saveFile, type PickedFile } from '../platform'
import { alphaCanvas } from './ai'
import { addBitmap, addBlankBitmap, collectBitmaps, decodeImage, getBitmap } from './bitmaps'
import * as ops from './docOps'
import { encodeCanvas, flattenFor } from './encode'
import { useEditor } from './store'

/**
 * Batch editing: the same look, auto-fix, size, background and watermark applied to many photos,
 * saved into a folder.
 * It uses its own GPU renderer, so the open document is not touched.
 */

const t = (k: string, o?: Record<string, unknown>) => i18next.t(k, o) as string

export interface BatchSettings {
  /** One-click filter id, or null. */
  look: string | null
  /** Auto-fix light and colour of every photo. */
  auto: boolean
  /** Longest side of the result (0 = keep the size). */
  longEdge: number
  format: ImageFormat
  quality: number
  /** Added to every file name, e.g. "-edited". */
  suffix: string
  /** Remove the background with AI: model URL, and the new colour (null = transparent). */
  background: { model: string; fill: string | null } | null
  /** Text in the corner of every photo (empty = none). */
  watermark: string
}

export interface BatchResult {
  done: number
  failed: string[]
  cancelled: boolean
}

/** Light / colour correction measured on a small copy of the photo. */
function autoValues(img: ImageBitmap) {
  const k = 160 / Math.max(img.width, img.height)
  const c = new OffscreenCanvas(Math.max(1, Math.round(img.width * k)), Math.max(1, Math.round(img.height * k)))
  const ctx = c.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(img, 0, 0, c.width, c.height)
  return autoEnhance(ctx.getImageData(0, 0, c.width, c.height).data)
}

function drawWatermark(c: OffscreenCanvas, text: string): void {
  const ctx = c.getContext('2d')!
  const size = Math.max(12, Math.round(Math.max(c.width, c.height) * 0.024))
  ctx.font = `600 ${size}px "Inter Variable", "Segoe UI", sans-serif`
  ctx.textAlign = 'right'
  ctx.textBaseline = 'bottom'
  ctx.fillStyle = 'rgba(255,255,255,0.8)'
  ctx.shadowColor = 'rgba(0,0,0,0.55)'
  ctx.shadowBlur = size / 4
  ctx.fillText(text, c.width - size, c.height - size * 0.8)
}

/** Free the pictures of this batch that no open document uses. */
function freeTemporary(): void {
  const used = new Set<string>()
  const h = useEditor.getState().hist
  if (h) for (const d of allHistoryStates(h)) for (const id of ops.usedBitmapIds(d)) used.add(id)
  collectBitmaps(used)
}

/** One photo with every setting applied, `longEdge` px on its longest side. */
async function renderPhoto(r: Renderer, f: PickedFile, s: BatchSettings, longEdge: number): Promise<OffscreenCanvas> {
  const img = await decodeImage(new Blob([(await f.read()) as BlobPart]), Math.min(maxImageSize(), r.maxTextureSize))
  const bm = addBitmap(img)
  let layer = ops.createLayer(bm.id, bm.width, bm.height, f.name)
  layer = { ...layer, adjust: s.auto ? autoValues(img) : {}, look: s.look ? { id: s.look, amount: 100 } : null }
  let doc = ops.createDoc(f.name, bm.width, bm.height, layer)
  uploadBitmap(r, getBitmap(bm.id)!)
  if (s.background) {
    const { alpha, w, h } = await ai.matte(s.background.model, await createImageBitmap(img))
    const mask = addBitmap(alphaCanvas(alpha, w, h))
    uploadBitmap(r, mask)
    doc = ops.setMask(doc, layer.id, { bitmapId: mask.id, enabled: true })
    if (s.background.fill) {
      const fill = addBlankBitmap(bm.width, bm.height, s.background.fill)
      uploadBitmap(r, fill)
      doc = { ...doc, layers: [ops.createLayer(fill.id, bm.width, bm.height, f.name), ...doc.layers] }
    }
  }
  const dims = scaleToLongEdge(bm.width, bm.height, longEdge)
  const px = r.exportPixels(buildScene(doc), dims.w, dims.h, flattenFor(s.format))
  const canvas = new OffscreenCanvas(px.w, px.h)
  canvas.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(px.data.buffer), px.w, px.h), 0, 0)
  if (s.watermark.trim()) drawWatermark(canvas, s.watermark.trim())
  r.retain(new Set(), new Set())
  return canvas
}

/** The first photo as it will come out (small), before running the whole batch. */
export async function previewBatch(f: PickedFile, s: BatchSettings): Promise<Blob> {
  const r = new Renderer(new OffscreenCanvas(16, 16))
  try {
    if (s.background) await aiReady()
    const c = await renderPhoto(r, f, s, Math.min(s.longEdge || 900, 900))
    return await c.convertToBlob({ type: 'image/png' })
  } finally {
    r.dispose()
    freeTemporary()
  }
}

export async function runBatch(
  files: PickedFile[],
  folder: string,
  s: BatchSettings,
  onProgress: (done: number, total: number, name: string) => void,
  signal?: AbortSignal
): Promise<BatchResult> {
  const fmt = IMAGE_FORMATS.find((f) => f.id === s.format)!
  const r = new Renderer(new OffscreenCanvas(16, 16))
  const res: BatchResult = { done: 0, failed: [], cancelled: false }
  const sep = folder.includes('\\') ? '\\' : '/'
  try {
    if (s.background) await aiReady()
    for (let i = 0; i < files.length; i++) {
      if (signal?.aborted) {
        res.cancelled = true
        break
      }
      const f = files[i]
      onProgress(i, files.length, f.name)
      try {
        const canvas = await renderPhoto(r, f, s, s.longEdge)
        const blob = await encodeCanvas(canvas, s.format, s.quality)
        const name = `${baseName(f.name)}${s.suffix}.${fmt.ext}`
        const saved = await saveFile(blob, name, [{ name: fmt.label, extensions: [fmt.ext] }], folder + sep + name)
        if (!saved) throw new Error(t('batch.notSaved'))
        res.done++
      } catch (e) {
        console.error(e)
        res.failed.push(f.name)
      } finally {
        freeTemporary()
      }
    }
    onProgress(files.length, files.length, '')
  } finally {
    r.dispose()
  }
  return res
}
