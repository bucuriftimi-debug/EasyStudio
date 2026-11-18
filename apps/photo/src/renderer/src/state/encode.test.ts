import { describe, expect, it } from 'vitest'
import { jpegToPdf } from './encode'

describe('jpegToPdf', () => {
  it('writes a PDF whose cross-reference table points at the real objects', () => {
    const pdf = new TextDecoder('latin1').decode(jpegToPdf(new Uint8Array([0xff, 0xd8, 1, 2, 0xff, 0xd9]), 1240, 1754))
    expect(pdf.startsWith('%PDF-1.4')).toBe(true)
    expect(pdf).toContain('/MediaBox [0 0 595.20 841.92]')
    const xref = Number(/startxref\n(\d+)/.exec(pdf)![1])
    expect(pdf.slice(xref, xref + 4)).toBe('xref')
    const offsets = [...pdf.slice(xref).matchAll(/(\d{10}) 00000 n/g)].map((m) => Number(m[1]))
    expect(offsets).toHaveLength(5)
    offsets.forEach((o, i) => expect(pdf.slice(o).startsWith(`${i + 1} 0 obj`)).toBe(true))
  })
})
