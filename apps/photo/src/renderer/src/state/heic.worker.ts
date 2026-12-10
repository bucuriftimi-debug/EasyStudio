/// <reference lib="webworker" />
/** Decodes iPhone photos (HEIC / HEIF) off the UI thread, so the window never freezes. */
import libheifModule from 'libheif-js/wasm-bundle'

declare const self: DedicatedWorkerGlobalScope

const libheif = (libheifModule as unknown as { default?: typeof libheifModule }).default ?? libheifModule

self.onmessage = async (e: MessageEvent<{ id: number; bytes: Uint8Array }>) => {
  const { id, bytes } = e.data
  try {
    const images = new libheif.HeifDecoder().decode(bytes)
    if (!images.length) throw new Error('Not a HEIC picture')
    try {
      const w = images[0].get_width()
      const h = images[0].get_height()
      const target = new ImageData(w, h)
      await new Promise<void>((resolve, reject) => images[0].display(target, (done) => (done ? resolve() : reject(new Error('HEIC decoding failed')))))
      self.postMessage({ id, w, h, data: target.data.buffer }, [target.data.buffer])
    } finally {
      for (const im of images) im.free()
    }
  } catch (err) {
    self.postMessage({ id, error: (err as Error).message ?? String(err) })
  }
}
