import { useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { RotateCcw } from 'lucide-react'
import { Button, Segmented, Slider } from '@easystudio/ui'
import { ProBadge } from '@easystudio/license'
import { curveValue, HSL_BANDS, type CurvePoint } from '@easystudio/gpu'
import * as A from '../state/actions'
import { isPro, requirePro } from '../state/pro'
import { beginGesture, commit, endGesture, getDoc } from '../state/store'
import { getRenderer, syncSources } from '../gpuHost'
import { layerSource } from '../state/gen'
import * as ops from '../state/docOps'
import type { Layer } from '../state/types'

const SIZE = 220
const IDENTITY: CurvePoint[] = [
  [0, 0],
  [1, 1]
]

const allowed = (t: (k: string) => string) => isPro() || requirePro(t('proFeature.curves'))

type Channel = 'rgb' | 'r' | 'g' | 'b'
const LINE: Record<Channel, string> = { rgb: 'var(--text-1)', r: '#ef4444', g: '#22c55e', b: '#3b82f6' }

/** How many pixels of the layer have each brightness (64 bars, square-root scaled), or null. */
function histogram(layer: Layer, channel: Channel): number[] | null {
  const r = getRenderer()
  const doc = getDoc()
  if (!r || !doc) return null
  syncSources(r, doc)
  const px = r.readSource(layerSource(layer).id, 200)
  if (!px) return null
  const bins = new Array<number>(64).fill(0)
  const d = px.data
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 8) continue
    const v = channel === 'r' ? d[i] : channel === 'g' ? d[i + 1] : channel === 'b' ? d[i + 2] : 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]
    bins[Math.min(63, v >> 2)]++
  }
  const max = Math.max(1, ...bins.map(Math.sqrt))
  return bins.map((b) => Math.sqrt(b) / max)
}

/** Tone curve: drag points, click to add one, double-click to remove it. */
export function CurvesEditor({ layer }: { layer: Layer }) {
  const { t } = useTranslation()
  const svg = useRef<SVGSVGElement>(null)
  const drag = useRef<number | null>(null)
  const [channel, setChannel] = useState<Channel>('rgb')
  const pts = (channel === 'rgb' ? layer.curve : layer.curveChannels?.[channel]) ?? IDENTITY
  const source = layer.type === 'raster' ? layer.bitmapId : layer.id
  const hist = useMemo(() => histogram(layer, channel), [source, channel]) // eslint-disable-line react-hooks/exhaustive-deps
  const histPath = hist ? `M0,${SIZE} ` + hist.map((v, i) => `L${((i + 0.5) * SIZE) / 64},${SIZE - v * SIZE * 0.9}`).join(' ') + ` L${SIZE},${SIZE} Z` : null
  const toPx = (p: CurvePoint) => [p[0] * SIZE, (1 - p[1]) * SIZE]
  const fromEvent = (e: React.PointerEvent): CurvePoint => {
    const r = svg.current!.getBoundingClientRect()
    return [Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), Math.min(1, Math.max(0, 1 - (e.clientY - r.top) / r.height))]
  }
  const path = Array.from({ length: 65 }, (_, i) => {
    const x = i / 64
    return `${i ? 'L' : 'M'}${(x * SIZE).toFixed(1)},${((1 - curveValue(pts, x)) * SIZE).toFixed(1)}`
  }).join(' ')

  const down = (e: React.PointerEvent) => {
    if (!allowed(t)) return
    const p = fromEvent(e)
    let i = pts.findIndex((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 0.05)
    const next = [...pts]
    if (i < 0) {
      next.push(p)
      next.sort((a, b) => a[0] - b[0])
      i = next.indexOf(p)
    }
    svg.current!.setPointerCapture(e.pointerId)
    drag.current = i
    beginGesture()
    A.setCurve(channel, next)
  }
  const move = (e: React.PointerEvent) => {
    const i = drag.current
    if (i === null) return
    const p = fromEvent(e)
    const next = [...pts]
    // Points keep their order; the two ends only move up and down.
    const lo = i === 0 ? 0 : next[i - 1][0] + 0.01
    const hi = i === next.length - 1 ? 1 : next[i + 1][0] - 0.01
    next[i] = [i === 0 ? 0 : i === next.length - 1 ? 1 : Math.min(hi, Math.max(lo, p[0])), p[1]]
    A.setCurve(channel, next)
  }
  const up = () => {
    if (drag.current === null) return
    drag.current = null
    endGesture(t('adjust.curves'))
  }
  const remove = (e: React.MouseEvent) => {
    const r = svg.current!.getBoundingClientRect()
    const p: CurvePoint = [(e.clientX - r.left) / r.width, 1 - (e.clientY - r.top) / r.height]
    const i = pts.findIndex((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 0.05)
    if (i <= 0 || i >= pts.length - 1) return
    beginGesture()
    A.setCurve(channel, pts.filter((_, k) => k !== i))
    endGesture(t('adjust.curves'))
  }

  return (
    <div className="curves">
      <Segmented<Channel>
        value={channel}
        onChange={setChannel}
        options={[
          { value: 'rgb', label: 'RGB' },
          { value: 'r', label: 'R' },
          { value: 'g', label: 'G' },
          { value: 'b', label: 'B' }
        ]}
      />
      <svg ref={svg} viewBox={`0 0 ${SIZE} ${SIZE}`} className="curves-box" onPointerDown={down} onPointerMove={move} onPointerUp={up} onDoubleClick={remove}>
        {[1, 2, 3].map((k) => (
          <g key={k} className="curves-grid">
            <line x1={(k * SIZE) / 4} y1={0} x2={(k * SIZE) / 4} y2={SIZE} />
            <line x1={0} y1={(k * SIZE) / 4} x2={SIZE} y2={(k * SIZE) / 4} />
          </g>
        ))}
        {histPath && <path className="curves-hist" d={histPath} />}
        <line className="curves-diag" x1={0} y1={SIZE} x2={SIZE} y2={0} />
        <path className="curves-line" d={path} style={{ stroke: LINE[channel] }} />
        {pts.map((p, i) => {
          const [x, y] = toPx(p)
          return <circle key={i} className="curves-pt" cx={x} cy={y} r={5} />
        })}
      </svg>
      <div className="curves-foot">
        <span className="field-hint">{t('adjust.curvesHint')}</span>
        <ProBadge />
        <Button size="sm" variant="ghost" disabled={!layer.curve && !layer.curveChannels} onClick={() => commit(t('adjust.curvesReset'), (d) => ops.updateLayer(d, layer.id, { curve: null, curveChannels: null }))}>
          <RotateCcw size={13} /> {t('adjust.curvesReset')}
        </Button>
      </div>
    </div>
  )
}

/** Hue, saturation and brightness of each colour band. */
export function HslEditor({ layer }: { layer: Layer }) {
  const { t } = useTranslation()
  const [band, setBand] = useState(0)
  const value = (which: 0 | 1 | 2) => layer.hsl?.[band * 3 + which] ?? 0
  const slider = (which: 0 | 1 | 2, label: string) => (
    <Slider
      label={label}
      min={-100}
      max={100}
      value={value(which)}
      onStart={() => allowed(t) && beginGesture()}
      onChange={(v) => isPro() && A.setHsl(band, which, v)}
      onCommit={() => endGesture(t('adjust.hsl'))}
    />
  )
  return (
    <div className="hsl">
      <div className="hsl-bands">
        {HSL_BANDS.map((b, i) => (
          <button
            key={b.id}
            type="button"
            className={`hsl-band${band === i ? ' on' : ''}${layer.hsl?.slice(i * 3, i * 3 + 3).some((v) => v) ? ' changed' : ''}`}
            style={{ background: b.color }}
            data-tip={t(`adjust.band_${b.id}`)}
            aria-label={t(`adjust.band_${b.id}`)}
            onClick={() => setBand(i)}
          />
        ))}
        <ProBadge />
      </div>
      {slider(0, t('adjust.hslHue'))}
      {slider(1, t('adjust.hslSat'))}
      {slider(2, t('adjust.hslLum'))}
      <Button size="sm" variant="ghost" disabled={!layer.hsl} onClick={() => commit(t('adjust.hslReset'), (d) => ops.updateLayer(d, layer.id, { hsl: null }))}>
        <RotateCcw size={13} /> {t('adjust.hslReset')}
      </Button>
    </div>
  )
}
