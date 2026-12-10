import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Copy, Crown, Download, Share2 } from 'lucide-react'
import { Button, Modal, Segmented, Slider } from '@easystudio/ui'
import { EXPORT_SIZES, formatBytes, IMAGE_FORMATS, scaleToLongEdge, type ImageFormat } from '@easystudio/core'
import * as A from '../../state/actions'
import { getDoc, useEditor } from '../../state/store'
import type { PhotoDoc } from '../../state/types'
import { ProBadge, useLicense } from '@easystudio/license'
import { exportLocked, FREE_EXPORT_EDGE, requirePro } from '../../state/pro'

const PREF_KEY = 'easystudio.photo.export'

function loadPrefs(): { format: ImageFormat; quality: number; size: string } {
  try {
    const p = JSON.parse(localStorage.getItem(PREF_KEY) ?? '{}')
    return { format: p.format ?? 'jpeg', quality: p.quality ?? 90, size: p.size ?? 'original' }
  } catch {
    return { format: 'jpeg', quality: 90, size: 'original' }
  }
}

export function ExportDialog({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation()
  const doc = getDoc()!
  const pro = useLicense((s) => s.status.pro)
  const prefs = useMemo(loadPrefs, [])
  // A cut-out (e.g. after "Remove background") should keep its transparency: suggest PNG.
  const cutout = doc.layers.some((l) => l.mask?.enabled)
  const [format, setFormatRaw] = useState<ImageFormat>(cutout && prefs.format === 'jpeg' ? 'png' : prefs.format === 'webp' && !pro ? 'jpeg' : prefs.format)
  const [quality, setQuality] = useState(prefs.quality)
  const [sizeId, setSizeId] = useState(prefs.size)
  const [wanted, setWanted] = useState<string | null>(null)
  const [estimate, setEstimate] = useState<{ key: string; blob: Blob } | null>(null)
  const [busy, setBusy] = useState(false)
  const seq = useRef(0)

  const long = Math.max(doc.width, doc.height)
  const sizes = EXPORT_SIZES.filter((s) => s.longEdge === 0 || s.longEdge < long)
  // Free: pictures up to FREE_EXPORT_EDGE px on the long side; bigger sizes are Pro.
  const edgeOf = (s: (typeof sizes)[number]) => (s.longEdge === 0 ? long : s.longEdge)
  const locked = (s: (typeof sizes)[number]) => exportLocked(edgeOf(s))
  const firstFree = sizes.find((s) => !locked(s)) ?? sizes[sizes.length - 1]
  const picked = sizes.find((s) => s.id === sizeId) ?? sizes[0]
  const size = locked(picked) ? firstFree : picked
  const setFormat = (f: ImageFormat) => (f !== 'webp' || requirePro(t('proFeature.webp'))) && setFormatRaw(f)
  // A Pro size is shown side by side with the free size before anything is asked.
  const pickSize = (id: string) => {
    const s = sizes.find((x) => x.id === id)!
    if (locked(s)) return setWanted(id)
    setWanted(null)
    setSizeId(id)
  }
  const wantedSize = wanted ? sizes.find((s) => s.id === wanted) : undefined
  const dims = scaleToLongEdge(doc.width, doc.height, size.longEdge)
  const fmt = IMAGE_FORMATS.find((f) => f.id === format)!
  const settings = { format, quality, width: dims.w, height: dims.h }
  const key = JSON.stringify(settings)

  useEffect(() => {
    try {
      localStorage.setItem(PREF_KEY, JSON.stringify({ format, quality, size: size.id }))
    } catch {
      /* ignore */
    }
    const my = ++seq.current
    const id = setTimeout(async () => {
      try {
        const blob = await A.renderExport(doc, settings)
        if (seq.current === my) setEstimate({ key, blob })
      } catch (e) {
        console.error(e)
      }
    }, 300)
    return () => clearTimeout(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  const ready = estimate?.key === key
  const doExport = async () => {
    setBusy(true)
    const ok = await A.exportImage(settings, ready ? estimate!.blob : undefined)
    setBusy(false)
    if (ok) onClose()
  }

  return (
    <Modal
      title={t('export.title')}
      onClose={onClose}
      width={460}
      footer={
        <>
          <Button onClick={onClose}>{t('dialog.cancel')}</Button>
          <Button variant="ghost" tip={t('social.tip')} onClick={() => useEditor.setState({ dialog: 'socialpack' })}>
            <Share2 size={15} />
          </Button>
          <Button tip={t('top.copyTip')} onClick={() => void A.copyToClipboard().then(onClose)} disabled={busy}>
            <Copy size={15} /> {t('top.copy')}
          </Button>
          <Button variant="primary" onClick={doExport} disabled={busy}>
            <Download size={15} /> {t('export.button')}
          </Button>
        </>
      }
    >
      <div className="export-form">
        <div className="es-field">
          <span>{t('export.format')}</span>
          <Segmented<ImageFormat> accent value={format} onChange={setFormat} options={IMAGE_FORMATS.map((f) => ({ value: f.id, label: f.id === 'webp' ? <>{f.label} <ProBadge /></> : f.label }))} />
          <small className="field-hint">{t(`export.${format === 'jpeg' ? 'jpg' : format}Hint`)}</small>
        </div>

        {fmt.lossy && <Slider label={t('export.quality')} min={10} max={100} defaultValue={90} value={quality} unit="%" onChange={setQuality} />}

        <label className="es-field">
          <span>{t('export.size')}</span>
          <select className="es-select" value={wanted ?? size.id} onChange={(e) => pickSize(e.target.value)}>
            {sizes.map((s) => (
              <option key={s.id} value={s.id}>
                {t(s.label)}
                {locked(s) ? `${s.longEdge === 0 ? ` (${long} px)` : ''} · PRO` : ''}
              </option>
            ))}
          </select>
        </label>

        {wantedSize && <ProCompare doc={doc} longEdge={edgeOf(wantedSize)} />}
        <div className="export-result">
          <span>{t('export.result')}</span>
          <strong>
            {dims.w} × {dims.h} px · {fmt.label}
          </strong>
          <em>{ready ? t('export.fileSize', { size: formatBytes(estimate!.blob.size) }) : t('export.estimating')}</em>
        </div>
      </div>
    </Modal>
  )
}

/** The same detail at the free size and at the Pro size, next to each other. */
function ProCompare({ doc, longEdge }: { doc: PhotoDoc; longEdge: number }) {
  const { t } = useTranslation()
  const [shots, setShots] = useState<{ free: string; pro: string } | null>(null)
  useEffect(() => {
    let alive = true
    const urls: string[] = []
    void (async () => {
      const full = scaleToLongEdge(doc.width, doc.height, longEdge)
      const small = scaleToLongEdge(doc.width, doc.height, FREE_EXPORT_EDGE)
      const render = async (w: number, h: number) => createImageBitmap(await A.renderExport(doc, { format: 'png', quality: 90, width: w, height: h }))
      const [big, little] = await Promise.all([render(full.w, full.h), render(small.w, small.h)])
      // A square from the middle of the picture, 1:1 at the Pro size.
      // Small enough to be shown at its real size, where the difference is visible.
      const side = Math.min(full.w, full.h, 220)
      const sx = (full.w - side) / 2
      const sy = (full.h - side) / 2
      const crop = async (img: ImageBitmap, k: number) => {
        const c = new OffscreenCanvas(side, side)
        const ctx = c.getContext('2d')!
        ctx.imageSmoothingQuality = 'high'
        ctx.drawImage(img, sx * k, sy * k, side * k, side * k, 0, 0, side, side)
        const url = URL.createObjectURL(await c.convertToBlob({ type: 'image/png' }))
        urls.push(url)
        return url
      }
      const result = { free: await crop(little, small.w / full.w), pro: await crop(big, 1) }
      big.close()
      little.close()
      if (alive) setShots(result)
    })()
    return () => {
      alive = false
      urls.forEach((u) => URL.revokeObjectURL(u))
    }
  }, [doc, longEdge])
  return (
    <div className="pro-compare">
      <p className="field-hint">{t('export.compareIntro', { px: FREE_EXPORT_EDGE, full: longEdge })}</p>
      <div className="pro-compare-row">
        <figure>
          {shots ? <img src={shots.free} alt="" /> : <div className="pro-compare-wait" />}
          <figcaption>{t('export.compareFree', { px: FREE_EXPORT_EDGE })}</figcaption>
        </figure>
        <figure>
          {shots ? <img src={shots.pro} alt="" /> : <div className="pro-compare-wait" />}
          <figcaption>
            <ProBadge /> {t('export.comparePro', { px: longEdge })}
          </figcaption>
        </figure>
      </div>
      <Button variant="primary" onClick={() => requirePro(t('proFeature.export', { px: FREE_EXPORT_EDGE }))}>
        <Crown size={15} /> {t('export.compareUnlock')}
      </Button>
    </div>
  )
}
