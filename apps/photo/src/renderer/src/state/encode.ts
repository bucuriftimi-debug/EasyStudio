import { IMAGE_FORMATS, type ImageFormat } from '@easystudio/core'

/** Formats without transparency are flattened on white. */
export const flattenFor = (f: ImageFormat): [number, number, number] | null => (f === 'jpeg' || f === 'pdf' ? [1, 1, 1] : null)

/** One-page PDF holding a JPEG. At 150 dpi a 1240 × 1754 px picture is exactly an A4 page. */
export function jpegToPdf(jpeg: Uint8Array, w: number, h: number): Uint8Array {
  const pageW = ((w * 72) / 150).toFixed(2)
  const pageH = ((h * 72) / 150).toFixed(2)
  const content = `q ${pageW} 0 0 ${pageH} 0 0 cm /Im0 Do Q`
  const text = new TextEncoder()
  const parts: Uint8Array[] = []
  const offsets: number[] = []
  let size = 0
  const add = (p: string | Uint8Array) => {
    const b = typeof p === 'string' ? text.encode(p) : p
    parts.push(b)
    size += b.length
  }
  const obj = (body: string) => {
    offsets.push(size)
    add(`${offsets.length} 0 obj\n${body}\nendobj\n`)
  }
  add('%PDF-1.4\n')
  obj('<< /Type /Catalog /Pages 2 0 R >>')
  obj('<< /Type /Pages /Kids [3 0 R] /Count 1 >>')
  obj(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`)
  offsets.push(size)
  add(`4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${w} /Height ${h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`)
  add(jpeg)
  add('\nendstream\nendobj\n')
  obj(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`)
  const xref = size
  add(`xref\n0 ${offsets.length + 1}\n0000000000 65535 f \n`)
  for (const o of offsets) add(`${String(o).padStart(10, '0')} 00000 n \n`)
  add(`trailer\n<< /Size ${offsets.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`)
  const out = new Uint8Array(size)
  let at = 0
  for (const p of parts) {
    out.set(p, at)
    at += p.length
  }
  return out
}

/** The finished picture as a file of the chosen format. */
export async function encodeCanvas(canvas: OffscreenCanvas, format: ImageFormat, quality: number): Promise<Blob> {
  const fmt = IMAGE_FORMATS.find((f) => f.id === format)!
  if (format !== 'pdf') return canvas.convertToBlob({ type: fmt.mime, quality: fmt.lossy ? quality / 100 : undefined })
  const jpeg = await canvas.convertToBlob({ type: 'image/jpeg', quality: quality / 100 })
  return new Blob([jpegToPdf(new Uint8Array(await jpeg.arrayBuffer()), canvas.width, canvas.height) as BlobPart], { type: fmt.mime })
}
