import { tileRect, tilesInRect, uid, type IRect } from '@easystudio/core'

/**
 * Pixel store. Documents reference bitmaps by id; bitmaps are never mutated, so undo snapshots
 * share them freely. A bitmap = an optional base image + 256×256 patch tiles that replace parts
 * of it. Painting creates a new bitmap that reuses the base and all untouched tiles, so an undo
 * step only costs the tiles that actually changed.
 */
export type BitmapSource = ImageBitmap | OffscreenCanvas

export interface StoredBitmap {
  id: string
  width: number
  height: number
  /** null = fully transparent */
  base: BitmapSource | null
  patches: ReadonlyMap<number, OffscreenCanvas>
}

const store = new Map<string, StoredBitmap>()

export function addBitmap(source: BitmapSource, id = uid('bm')): StoredBitmap {
  const bm: StoredBitmap = { id, width: source.width, height: source.height, base: source, patches: new Map() }
  store.set(id, bm)
  return bm
}

/** A bitmap filled with one colour, or fully transparent (costs no memory) when color is null. */
export function addBlankBitmap(w: number, h: number, color: string | null, id = uid('bm')): StoredBitmap {
  if (color) return addBitmap(solidBitmap(w, h, color), id)
  const bm: StoredBitmap = { id, width: w, height: h, base: null, patches: new Map() }
  store.set(id, bm)
  return bm
}

export function getBitmap(id: string): StoredBitmap | undefined {
  return store.get(id)
}

/**
 * New bitmap = parent with the tiles inside `rect` replaced by `data` (straight-alpha RGBA of
 * exactly rect.w × rect.h, rect aligned to tiles).
 */
export function derivePatched(parent: StoredBitmap, rect: IRect, data: ImageData, onlyTiles?: number[], id = uid('bm')): StoredBitmap {
  const patches = new Map(parent.patches)
  const only = onlyTiles ? new Set(onlyTiles) : null
  for (const i of tilesInRect(rect, parent.width, parent.height)) {
    if (only && !only.has(i)) continue
    const tr = tileRect(i, parent.width, parent.height)
    const c = new OffscreenCanvas(tr.w, tr.h)
    c.getContext('2d')!.putImageData(data, rect.x - tr.x, rect.y - tr.y, tr.x - rect.x, tr.y - rect.y, tr.w, tr.h)
    patches.set(i, c)
  }
  const bm: StoredBitmap = { id, width: parent.width, height: parent.height, base: parent.base, patches }
  store.set(id, bm)
  return bm
}

export function collectBitmaps(used: Set<string>): void {
  const liveSources = new Set<BitmapSource>()
  for (const [id, bm] of store) if (used.has(id) && bm.base) liveSources.add(bm.base)
  for (const [id, bm] of store) {
    if (used.has(id)) continue
    // Bases are shared between versions: only close an ImageBitmap nobody else uses.
    if (bm.base instanceof ImageBitmap && !liveSources.has(bm.base)) bm.base.close()
    store.delete(id)
  }
}

/** Draw a bitmap (base + patches) into a 2D context at its natural size. */
export function drawBitmap(ctx: OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D, bm: StoredBitmap): void {
  if (bm.base) ctx.drawImage(bm.base, 0, 0)
  for (const [i, tile] of bm.patches) {
    const r = tileRect(i, bm.width, bm.height)
    ctx.clearRect(r.x, r.y, r.w, r.h)
    ctx.drawImage(tile, r.x, r.y)
  }
}

export function composeBitmap(bm: StoredBitmap): OffscreenCanvas {
  const c = new OffscreenCanvas(bm.width, bm.height)
  drawBitmap(c.getContext('2d')!, bm)
  return c
}

export function bitmapImageData(bm: StoredBitmap): ImageData {
  return composeBitmap(bm).getContext('2d')!.getImageData(0, 0, bm.width, bm.height)
}

/** iPhone photos (HEIC / HEIF), recognised by their content and not by the file name. */
export function isHeic(head: Uint8Array): boolean {
  const text = String.fromCharCode(...head.subarray(0, 32))
  return text.slice(4, 8) === 'ftyp' && /^(hei[cxms]|hev[cxms]|mif1|msf1)/.test(text.slice(8, 12)) && !text.includes('avif')
}

let heicWorker: Worker | null = null
let heicSeq = 0
const heicJobs = new Map<number, { resolve: (img: ImageData) => void; reject: (e: Error) => void }>()

/** HEIC is decoded in a worker (state/heic.worker.ts), so the window stays responsive. */
function decodeHeic(blob: Blob): Promise<ImageData> {
  if (!heicWorker) {
    heicWorker = new Worker(new URL('./heic.worker.ts', import.meta.url), { type: 'module', name: 'easystudio-heic' })
    heicWorker.onmessage = (e: MessageEvent<{ id: number; w?: number; h?: number; data?: ArrayBuffer; error?: string }>) => {
      const job = heicJobs.get(e.data.id)
      heicJobs.delete(e.data.id)
      if (!job) return
      if (e.data.error || !e.data.data) job.reject(new Error(e.data.error ?? 'HEIC decoding failed'))
      else job.resolve(new ImageData(new Uint8ClampedArray(e.data.data), e.data.w!, e.data.h!))
    }
  }
  const id = ++heicSeq
  return blob.arrayBuffer().then(
    (buf) =>
      new Promise<ImageData>((resolve, reject) => {
        heicJobs.set(id, { resolve, reject })
        heicWorker!.postMessage({ id, bytes: new Uint8Array(buf) }, [buf])
      })
  )
}

/** Decode an image file (PNG/JPG/WebP/HEIC/…) into a premultiplied bitmap, respecting EXIF rotation. */
export async function decodeImage(blob: Blob, maxSize: number): Promise<ImageBitmap> {
  const opts: ImageBitmapOptions = {
    premultiplyAlpha: 'premultiply',
    colorSpaceConversion: 'default',
    imageOrientation: 'from-image'
  }
  const heic = isHeic(new Uint8Array(await blob.slice(0, 32).arrayBuffer()))
  let bmp = await createImageBitmap(heic ? await decodeHeic(blob) : blob, opts)
  if (Math.max(bmp.width, bmp.height) > maxSize) {
    const k = maxSize / Math.max(bmp.width, bmp.height)
    const scaled = await createImageBitmap(bmp, {
      ...opts,
      resizeWidth: Math.round(bmp.width * k),
      resizeHeight: Math.round(bmp.height * k),
      resizeQuality: 'high'
    })
    bmp.close()
    bmp = scaled
  }
  return bmp
}

export function solidBitmap(w: number, h: number, color: string | null): OffscreenCanvas {
  const c = new OffscreenCanvas(w, h)
  if (color) {
    const ctx = c.getContext('2d')!
    ctx.fillStyle = color
    ctx.fillRect(0, 0, w, h)
  }
  return c
}

export async function bitmapToPng(bm: StoredBitmap): Promise<Blob> {
  return composeBitmap(bm).convertToBlob({ type: 'image/png' })
}
