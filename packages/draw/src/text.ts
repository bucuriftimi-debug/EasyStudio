/**
 * Text drawn to a canvas: shared by EasyStudio Photo (text layers) and Video (titles).
 * Text is stored as settings (editable forever) and rendered on demand at any scale.
 */

export interface TextStyle {
  text: string
  font: string
  /** px (document pixels at scale 1) */
  size: number
  weight: number
  italic: boolean
  color: string
  fill: boolean
  align: 'left' | 'center' | 'right'
  lineHeight: number
  letterSpacing: number
  uppercase: boolean
  strokeColor: string
  strokeWidth: number
  shadowColor: string
  shadowBlur: number
  shadowX: number
  shadowY: number
  bgColor: string
  bgEnabled: boolean
  bgRadius: number
  bgPadding: number
  /** Bend into an arc: -100 (a smile) … 100 (a rainbow). The lines are joined on one arc. */
  curve?: number
  /** Fill from `color` (top) to `color2` (bottom). */
  gradient?: boolean
  color2?: string
}

export const DEFAULT_TEXT: TextStyle = {
  text: 'Your text',
  font: 'Montserrat',
  size: 96,
  weight: 700,
  italic: false,
  color: '#ffffff',
  fill: true,
  align: 'center',
  lineHeight: 1.15,
  letterSpacing: 0,
  uppercase: false,
  strokeColor: '#000000',
  strokeWidth: 0,
  shadowColor: '#000000',
  shadowBlur: 0,
  shadowX: 0,
  shadowY: 0,
  bgColor: '#7b6bff',
  bgEnabled: false,
  bgRadius: 16,
  bgPadding: 24
}

let epoch = 0
const pendingFonts = new Set<string>()
let onFontLoaded: (() => void) | null = null

/** Bumped every time a web font finishes loading (part of cache keys, so text is redrawn). */
export const fontEpoch = () => epoch

/** Called when a web font finishes loading, so text can be redrawn with the right typeface. */
export function setFontLoadedListener(fn: () => void): void {
  onFontLoaded = fn
}

export function fontString(s: TextStyle, scale = 1): string {
  return `${s.italic ? 'italic ' : ''}${s.weight} ${s.size * scale}px "${s.font}", "Inter Variable", sans-serif`
}

function ensureFont(s: TextStyle): void {
  if (typeof document === 'undefined' || !document.fonts) return
  const f = fontString(s)
  if (document.fonts.check(f) || pendingFonts.has(f)) return
  pendingFonts.add(f)
  document.fonts
    .load(f)
    .then(() => {
      epoch++
      onFontLoaded?.()
    })
    .catch(() => undefined)
}

const scratch = new OffscreenCanvas(1, 1).getContext('2d')!

interface TextLayout {
  lines: string[]
  /** Arc text: every letter with its centre (in the content box) and its turn. */
  arc: { ch: string; x: number; y: number; rot: number }[] | null
  lh: number
  contentW: number
  contentH: number
  pad: number
  bgPad: number
  w: number
  h: number
}

function layoutText(s: TextStyle): TextLayout {
  scratch.font = fontString(s)
  scratch.letterSpacing = `${s.letterSpacing}px`
  const raw = s.uppercase ? s.text.toUpperCase() : s.text
  const curve = Math.max(-100, Math.min(100, s.curve ?? 0))
  const lines = (raw.length ? raw : ' ').split('\n')
  const widths = lines.map((l) => scratch.measureText(l.length ? l : ' ').width)
  const lh = s.size * s.lineHeight
  let contentW = Math.max(s.size * 0.3, ...widths)
  let contentH = lh * lines.length
  let arc: TextLayout['arc'] = null
  if (curve) {
    // The longest line covers up to half a circle; the other lines follow on circles with the
    // same centre, one line height apart. The box is made around all the letters.
    const angle = (curve / 100) * Math.PI
    const up = angle > 0
    const R0 = Math.max(...widths) / Math.abs(angle)
    const pts: { ch: string; x: number; y: number; rot: number }[] = []
    lines.forEach((line, i) => {
      const R = Math.max(lh, up ? R0 - i * lh : R0 + i * lh)
      const a = widths[i] / R
      let along = 0
      for (const ch of [...line]) {
        const cw = scratch.measureText(ch).width
        const phi = -a / 2 + (along + cw / 2) / R
        along += cw
        pts.push({ ch, x: R * Math.sin(phi), y: up ? -R * Math.cos(phi) : R * Math.cos(phi), rot: up ? phi : -phi })
      }
    })
    const m = s.size * 0.75
    const minX = Math.min(...pts.map((p) => p.x)) - m
    const minY = Math.min(...pts.map((p) => p.y)) - m
    contentW = Math.max(...pts.map((p) => p.x)) + m - minX
    contentH = Math.max(...pts.map((p) => p.y)) + m - minY
    arc = pts.map((p) => ({ ...p, x: p.x - minX, y: p.y - minY }))
  }
  const bgPad = s.bgEnabled ? s.bgPadding : 0
  const shadow = s.shadowBlur > 0 || s.shadowX || s.shadowY ? s.shadowBlur * 1.5 + Math.max(Math.abs(s.shadowX), Math.abs(s.shadowY)) : 0
  const pad = Math.ceil(bgPad + Math.max(s.strokeWidth, 0) + shadow + 4)
  return { lines, arc, lh, contentW, contentH, pad, bgPad, w: Math.ceil(contentW + pad * 2), h: Math.ceil(contentH + pad * 2) }
}

/** Logical size of a text layer (document px at scale 1). */
export function measureText(s: TextStyle): { w: number; h: number } {
  ensureFont(s)
  const l = layoutText(s)
  return { w: l.w, h: l.h }
}

/** Draw the text at `scale` (1 = its size in document pixels). */
export function renderText(s: TextStyle, scale: number): OffscreenCanvas {
  ensureFont(s)
  const L = layoutText(s)
  const c = new OffscreenCanvas(Math.max(1, Math.ceil(L.w * scale)), Math.max(1, Math.ceil(L.h * scale)))
  const ctx = c.getContext('2d')!
  ctx.scale(scale, scale)
  if (s.bgEnabled) {
    ctx.fillStyle = s.bgColor
    ctx.beginPath()
    ctx.roundRect(L.pad - L.bgPad, L.pad - L.bgPad, L.contentW + L.bgPad * 2, L.contentH + L.bgPad * 2, s.bgRadius)
    ctx.fill()
  }
  ctx.font = fontString(s)
  ctx.letterSpacing = `${s.letterSpacing}px`
  ctx.textBaseline = 'middle'
  ctx.textAlign = s.align
  const x = s.align === 'left' ? L.pad : s.align === 'center' ? L.pad + L.contentW / 2 : L.pad + L.contentW
  const hasShadow = s.shadowBlur > 0 || s.shadowX !== 0 || s.shadowY !== 0
  const setShadow = (on: boolean) => {
    ctx.shadowColor = on ? s.shadowColor : 'transparent'
    ctx.shadowBlur = on ? s.shadowBlur * scale : 0
    ctx.shadowOffsetX = on ? s.shadowX * scale : 0
    ctx.shadowOffsetY = on ? s.shadowY * scale : 0
  }
  // Gradient from the top to the bottom of the text (of each letter on an arc).
  const fillStyle = (y0: number, y1: number): string | CanvasGradient => {
    if (!s.gradient) return s.color
    const g = ctx.createLinearGradient(0, y0, 0, y1)
    g.addColorStop(0, s.color)
    g.addColorStop(1, s.color2 ?? s.color)
    return g
  }
  const drawPiece = (text: string, x: number, y: number, y0 = L.pad, y1 = L.pad + L.contentH) => {
    if (s.strokeWidth > 0) {
      setShadow(hasShadow)
      ctx.lineJoin = 'round'
      ctx.miterLimit = 2
      ctx.lineWidth = s.strokeWidth * (s.fill ? 2 : 1)
      ctx.strokeStyle = s.strokeColor
      ctx.strokeText(text, x, y)
      setShadow(false)
    } else setShadow(hasShadow)
    if (s.fill) {
      ctx.fillStyle = fillStyle(y0, y1)
      ctx.fillText(text, x, y)
    }
    setShadow(false)
  }
  if (L.arc) {
    // Letter by letter along the arcs, each one turned to follow its arc.
    ctx.textAlign = 'center'
    for (const g of L.arc) {
      ctx.save()
      ctx.translate(L.pad + g.x, L.pad + g.y)
      ctx.rotate(g.rot)
      drawPiece(g.ch, 0, 0, -s.size / 2, s.size / 2)
      ctx.restore()
    }
    return c
  }
  L.lines.forEach((line, i) => {
    const y = L.pad + L.lh * i + L.lh / 2
    drawPiece(line, x, y)
  })
  return c
}
