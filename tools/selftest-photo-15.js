// Runs inside EasyStudio Photo (Electron --selftest --license free --selftest-image <photo.heic>).
// Version 1.5: the 20 new templates, refining a cut-out, curves per channel, the editable collage,
// the free / Pro export comparison, the AI counter, batch preview, export for social media,
// HEIC in a worker and arc text on several lines. Needs the folder .cache/tmp/v15-out.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
for (let i = 0; i < 100 && !window.__es; i++) await wait(100)
const { actions: A, store: S, license: L, templates: T, collage: C, batch: B, refine: R, socialPack: P } = window.__es
const res = {}
const auto = setInterval(() => S.useEditor.getState().question?.resolve(true), 100)
for (const b of document.querySelectorAll('.es-modal button')) if (/înțeles|got it/i.test(b.textContent)) b.click()
const doc = () => S.getDoc()
const setPro = (pro) => L.useLicense.setState({ status: { ...L.useLicense.getState().status, pro } })
const pixel = async (x, y) => {
  const d = doc()
  const c = new OffscreenCanvas(d.width, d.height)
  const g = c.getContext('2d', { willReadFrequently: true })
  g.drawImage(await createImageBitmap(await A.renderExport(d, { format: 'png', quality: 90, width: d.width, height: d.height })), 0, 0)
  return [...g.getImageData(x, y, 1, 1).data.slice(0, 3)]
}

// Templates: 46, the new ones build
setPro(true)
res.templates = T.TEMPLATES.length
const fresh = T.TEMPLATES.slice(26)
const built = []
for (const tpl of fresh) {
  await A.openTemplate(tpl)
  await wait(50)
  built.push(`${tpl.id}:${doc().layers.length}`)
}
res.newTemplates = built

// HEIC (decoded in a worker), cut out, then refine the edges
const heic = await (await fetch('/__selftest.png')).blob()
const t0 = performance.now()
await A.openBytes('iphone.heic', heic)
res.heic = { w: doc().width, ms: Math.round(performance.now() - t0) }
await window.__es.ai.removeBackground()
const mask0 = doc().layers[0].mask?.bitmapId
res.refined = await R.refineEdges({ smart: true, shift: 30, soft: 10 })
res.maskChanged = !!mask0 && doc().layers[0].mask?.bitmapId !== mask0

// Curves per channel on a grey picture
const g1 = new OffscreenCanvas(400, 300)
const gc = g1.getContext('2d')
gc.fillStyle = '#808080'
gc.fillRect(0, 0, 400, 300)
await A.openBytes('grey.png', await g1.convertToBlob())
await wait(200)
A.setCurve('r', [[0, 0], [0.5, 0.2], [1, 1]])
res.redCurve = await pixel(200, 150)
A.setCurve('rgb', [[0, 0], [0.5, 0.8], [1, 1]])
res.bothCurves = await pixel(200, 150)
S.useEditor.setState({ mode: 'pro', panel: 'adjust' })
await wait(300)
res.histogram = !!document.querySelector('.curves-hist')

// Arc text on two lines
A.addText()
A.updateText({ text: 'Happy', curve: 50 })
const one = Math.round(doc().layers.at(-1).height)
A.updateText({ text: 'Happy\nSummer days', curve: 50 })
res.arcTwoLines = { one, two: Math.round(doc().layers.at(-1).height) }

// Collage: zoom and move a photo in its cell, swap two cells
const files = []
for (const color of ['#ef4444', '#3b82f6', '#10b981', '#f59e0b']) {
  const c = new OffscreenCanvas(1200, 800)
  const g = c.getContext('2d')
  g.fillStyle = color
  g.fillRect(0, 0, 1200, 800)
  g.fillStyle = '#ffffff'
  g.fillRect(0, 0, 300, 800)
  const data = new Uint8Array(await (await c.convertToBlob()).arrayBuffer())
  files.push({ name: `${color}.png`, path: null, read: async () => data })
}
const layout = C.COLLAGE_LAYOUTS.find((l) => l.id === '4')
await A.createCollage({ layout, width: 1080, height: 1080, gap: 20, radius: 0, background: '#000000' }, files)
await wait(200)
const cells = doc().layers.filter((l) => l.cell)
res.cells = cells.map((l) => `${l.name}:${!!l.cell.srcId}`)
const first = cells[0]
S.useEditor.setState({ panel: 'props' })
A.selectLayer(first.id)
await wait(200)
res.cellPanel = !!document.querySelector('.props-section') && document.body.textContent.includes('Zoom')
const before = first.bitmapId
S.beginGesture()
C.reframeCell(first.id, { zoom: 2, x: -1 })
S.endGesture('test')
res.reframed = doc().layers.find((l) => l.id === first.id).bitmapId !== before
const p = first.transform
const target = C.cellSwapTarget(doc(), first.id, { x: cells[1].transform.cx, y: cells[1].transform.cy })
res.swapTarget = target === cells[1].id
C.swapCells(first.id, cells[1].id)
res.afterSwap = doc().layers.filter((l) => l.cell).slice(0, 2).map((l) => l.name)
res.positionKept = doc().layers.find((l) => l.id === first.id).transform.cx === p.cx

// Free version: AI counter and the Pro comparison in the export window
setPro(false)
document.querySelector('.ai-btn').click()
await wait(200)
res.aiCounter = [...document.querySelectorAll('button')].map((b) => b.textContent).find((x) => /Gratuit azi|Free today/.test(x))
document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
document.querySelector('.ai-btn').click()
await wait(100)
const big = new OffscreenCanvas(3000, 2000)
const bg = big.getContext('2d')
bg.fillStyle = '#334155'
bg.fillRect(0, 0, 3000, 2000)
bg.fillStyle = '#ffffff'
bg.font = '120px sans-serif'
bg.fillText('Fine detail 123', 900, 1050)
await A.openBytes('big.png', await big.convertToBlob())
await wait(200)
S.useEditor.setState({ dialog: 'export' })
await wait(400)
const select = document.querySelector('.es-modal select')
const locked = [...select.options].find((o) => o.textContent.includes('PRO'))
select.value = locked.value
select.dispatchEvent(new Event('change', { bubbles: true }))
for (let i = 0; i < 40 && document.querySelectorAll('.pro-compare img').length < 2; i++) await wait(100)
res.compareImages = document.querySelectorAll('.pro-compare img').length
res.proDialogAsked = !!L.useLicense.getState().dialog

// Batch preview and the social media pack
const preview = await B.previewBatch(files[0], { look: 'warm', auto: false, longEdge: 800, format: 'jpeg', quality: 85, suffix: '', background: null, watermark: '© Test' })
res.batchPreview = preview.size
S.useEditor.setState({ dialog: null })
const BS = String.fromCharCode(92)
const folder = (ROOT + '.cache/tmp/v15-out').split('/').join(BS)
res.socialSaved = await P.exportSocialPack(['post', 'portrait', 'story', 'thumb', 'cover'], 'blur', 'jpeg', folder)

// For the screenshot: the export window with the comparison
S.useEditor.setState({ dialog: 'export', toasts: [] })
await wait(300)
const s2 = document.querySelector('.es-modal select')
s2.value = [...s2.options].find((o) => o.textContent.includes('PRO')).value
s2.dispatchEvent(new Event('change', { bubbles: true }))
await wait(2500)
clearInterval(auto)
return res
