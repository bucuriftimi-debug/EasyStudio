import i18next from 'i18next'
import { saveFile } from '../platform'
import { renderExport } from './actions'
import { encodeCanvas } from './encode'
import { getDoc, setBusy, toast } from './store'

/**
 * "Export for social media": the open picture in every common shape at once, each one filled
 * (cropped from the centre) or fitted whole on a blurred copy of itself. All sizes are within the
 * free limit.
 */

const t = (k: string, o?: Record<string, unknown>) => i18next.t(k, o) as string

export const SOCIAL_FORMATS = [
  { id: 'post', w: 1080, h: 1080 },
  { id: 'portrait', w: 1080, h: 1350 },
  { id: 'story', w: 1080, h: 1920 },
  { id: 'thumb', w: 1280, h: 720 },
  { id: 'cover', w: 1640, h: 624 }
] as const

export type SocialFormatId = (typeof SOCIAL_FORMATS)[number]['id']
export type SocialFit = 'fill' | 'blur'

/** One shape: `fill` crops to cover it, `blur` shows everything on a blurred, darker copy. */
export function socialCanvas(src: ImageBitmap | OffscreenCanvas, w: number, h: number, fit: SocialFit): OffscreenCanvas {
  const c = new OffscreenCanvas(w, h)
  const ctx = c.getContext('2d')!
  ctx.imageSmoothingQuality = 'high'
  const cover = Math.max(w / src.width, h / src.height)
  const draw = (k: number) => ctx.drawImage(src, (w - src.width * k) / 2, (h - src.height * k) / 2, src.width * k, src.height * k)
  if (fit === 'fill') {
    draw(cover)
    return c
  }
  ctx.filter = `blur(${Math.round(Math.max(w, h) / 30)}px) brightness(0.8)`
  draw(cover * 1.1)
  ctx.filter = 'none'
  draw(Math.min(w / src.width, h / src.height))
  return c
}

export async function exportSocialPack(ids: SocialFormatId[], fit: SocialFit, format: 'jpeg' | 'png', folder: string): Promise<number> {
  const doc = getDoc()
  if (!doc || !ids.length) return 0
  setBusy(t('social.working'))
  try {
    // One render, big enough for the largest shape.
    const k = Math.min(1, 3840 / Math.max(doc.width, doc.height))
    const full = await createImageBitmap(await renderExport(doc, { format: 'png', quality: 100, width: Math.round(doc.width * k), height: Math.round(doc.height * k) }))
    const sep = folder.includes('\\') ? '\\' : '/'
    const ext = format === 'jpeg' ? 'jpg' : 'png'
    let done = 0
    for (const f of SOCIAL_FORMATS.filter((x) => ids.includes(x.id))) {
      const blob = await encodeCanvas(socialCanvas(full, f.w, f.h, fit), format, 90)
      const name = `${doc.name}-${t(`social.file_${f.id}`)}.${ext}`
      if (await saveFile(blob, name, [{ name: ext.toUpperCase(), extensions: [ext] }], folder + sep + name)) done++
    }
    full.close()
    toast(t('social.done', { count: done }), 'success', 6000)
    return done
  } catch (e) {
    console.error(e)
    toast(t('export.failed', { msg: (e as Error).message }), 'error', 6000)
    return 0
  } finally {
    setBusy(null)
  }
}
