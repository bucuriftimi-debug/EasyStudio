// Runs inside EasyStudio Photo (Electron --selftest --license pro --selftest-image <photo.heic>).
// Version 1.3: HEIC opening, change background, spot and red-eye retouching, straightening,
// PDF export and batch background removal with a watermark.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
for (let i = 0; i < 100 && !window.__es; i++) await wait(100)
const { actions: A, store: S, backdrop: D, heal: H, batch: B, bitmaps: BM, ai: AI } = window.__es
const res = {}
const auto = setInterval(() => S.useEditor.getState().question?.resolve(true), 100)
const doc = () => S.getDoc()
const pixel = async (x, y) => {
  const d = doc()
  const blob = await A.renderExport(d, { format: 'png', quality: 90, width: d.width, height: d.height })
  const bmp = await createImageBitmap(blob)
  const c = new OffscreenCanvas(d.width, d.height)
  const g = c.getContext('2d', { willReadFrequently: true })
  g.drawImage(bmp, 0, 0)
  return [...g.getImageData(x, y, 1, 1).data]
}

// HEIC
const heic = await (await fetch('/__selftest.png')).blob()
res.heicDetected = BM.isHeic(new Uint8Array(await heic.slice(0, 32).arrayBuffer()))
await A.openBytes('iphone.heic', heic)
await wait(300)
res.heic = { w: doc().width, h: doc().height, corner: await pixel(5, 5) }

// Change background: colour, again with blur (replaces it), then shadow + outline
const base = { color: '#00ff00', color2: '#0000ff', blur: 40, image: null, shadow: false, outline: false, outlineColor: '#ffffff' }
res.bgColor = await D.changeBackground({ ...base, kind: 'color' })
res.afterColor = { layers: doc().layers.map((l) => l.name), masked: doc().layers.at(-1).mask?.enabled, corner: await pixel(2, 2) }
await D.changeBackground({ ...base, kind: 'blur' })
res.afterBlur = { layers: doc().layers.length, corner: await pixel(2, 2) }
await D.changeBackground({ ...base, kind: 'gradient', shadow: true, outline: true })
res.afterExtras = doc().layers.map((l) => `${l.name}:${l.opacity}`)
S.undo()
S.undo()
S.undo()
res.afterUndo = doc().layers.length

// Retouching on a picture with a dark spot and a red pupil
const c = new OffscreenCanvas(600, 400)
const g = c.getContext('2d')
g.fillStyle = '#c8a08c'
g.fillRect(0, 0, 600, 400)
g.fillStyle = '#201010'
g.beginPath()
g.arc(150, 200, 8, 0, 7)
g.fill()
g.fillStyle = '#dc2828'
g.beginPath()
g.arc(450, 200, 10, 0, 7)
g.fill()
await A.openBytes('skin.png', await c.convertToBlob())
await wait(200)
res.beforeHeal = { spot: await pixel(150, 200), eye: await pixel(450, 200) }
H.healStroke([{ x: 150, y: 200 }], 22)
H.redEyeAt({ x: 450, y: 200 }, 30)
res.afterHeal = { spot: await pixel(150, 200), eye: await pixel(450, 200) }
H.redEyeAt({ x: 50, y: 50 }, 30)
res.noRedToast = S.useEditor.getState().toasts.at(-1)?.text

// Straighten through the crop tool: live, cancel takes it back, apply keeps it
A.startCrop()
await wait(200)
const range = [...document.querySelectorAll('.mini-slider input[type=range]')].find((r) => r.step === '0.1')
const setRange = (v) => {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(range, String(v))
  range.dispatchEvent(new Event('input', { bubbles: true }))
}
setRange(5)
await wait(100)
res.straightenLive = doc().layers[0].transform
A.cancelCrop()
await wait(100)
res.straightenCancelled = doc().layers[0].transform.rot
A.startCrop()
await wait(200)
const range2 = [...document.querySelectorAll('.mini-slider input[type=range]')].find((r) => r.step === '0.1')
Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(range2, '-3')
range2.dispatchEvent(new Event('input', { bubbles: true }))
await wait(100)
A.applyCrop()
await wait(100)
res.straightenApplied = { rot: doc().layers[0].transform.rot, gesture: !!S.useEditor.getState().gestureBase, corner: (await pixel(1, 1))[3] }

// PDF
const pdf = await A.renderExport(doc(), { format: 'pdf', quality: 85, width: 600, height: 400 })
res.pdf = { head: await pdf.slice(0, 8).text(), type: pdf.type, bytes: pdf.size }

// Batch: background removed, transparent + on a colour, with a watermark
const photo = new Uint8Array(await heic.arrayBuffer())
const files = [{ name: 'batch.heic', path: null, read: async () => photo }]
const BS = String.fromCharCode(92)
const folder = (ROOT + '.cache/tmp/v13-out').split('/').join(BS)
const urls = await AI.prepareModels?.(['matte'])
const model = urls?.matte ?? 'app://photo/models/isnet-general.onnx'
const common = { look: null, auto: false, longEdge: 900, quality: 85, watermark: '© EasyStudio' }
res.batchClear = await B.runBatch(files, folder, { ...common, format: 'png', suffix: '-clear', background: { model, fill: null } }, () => {})
res.batchColor = await B.runBatch(files, folder, { ...common, format: 'jpeg', suffix: '-color', background: { model, fill: '#ffcc00' } }, () => {})
res.batchPdf = await B.runBatch(files, folder, { ...common, format: 'pdf', suffix: '-doc', background: null }, () => {})

// The dialog and the new tool, for the screenshot
S.useEditor.setState({ tool: 'heal', dialog: 'background' })
await wait(500)
res.dialog = document.querySelector('.es-modal h2')?.textContent
clearInterval(auto)
return res
