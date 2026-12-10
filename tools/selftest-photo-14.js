// Runs inside EasyStudio Photo (Electron --selftest --license free). Version 1.4: curves and HSL
// (their effect on the pixels), arc and gradient text, copy with the free size limit, the Pro
// reminder card and the clearer Pro window.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
for (let i = 0; i < 100 && !window.__es; i++) await wait(100)
const { actions: A, store: S, license: L } = window.__es
const res = {}
const auto = setInterval(() => S.useEditor.getState().question?.resolve(true), 100)
const doc = () => S.getDoc()
const pixel = async (x, y) => {
  const d = doc()
  const blob = await A.renderExport(d, { format: 'png', quality: 90, width: d.width, height: d.height })
  const c = new OffscreenCanvas(d.width, d.height)
  const g = c.getContext('2d', { willReadFrequently: true })
  g.drawImage(await createImageBitmap(blob), 0, 0)
  return [...g.getImageData(x, y, 1, 1).data.slice(0, 3)]
}

for (const b of document.querySelectorAll('.es-modal button')) if (/înțeles|got it/i.test(b.textContent)) b.click()
// A 2400 px picture: grey on the left, red on the right.
const c = new OffscreenCanvas(2400, 1200)
const g = c.getContext('2d')
g.fillStyle = '#808080'
g.fillRect(0, 0, 1200, 1200)
g.fillStyle = '#d02020'
g.fillRect(1200, 0, 1200, 1200)
await A.openBytes('test.png', await c.convertToBlob())
await wait(300)
L.useLicense.setState({ status: { ...L.useLicense.getState().status, pro: true } })
res.grey0 = await pixel(600, 600)
A.setCurve([[0, 0], [0.5, 0.8], [1, 1]])
res.greyCurve = await pixel(600, 600)
res.red0 = await pixel(1800, 600)
A.setHsl(0, 1, -100)
res.redHsl = await pixel(1800, 600)
res.layer = { curve: doc().layers[0].curve?.length, hsl: doc().layers[0].hsl?.filter(Boolean).length }
S.undo()
S.undo()
res.afterUndo = { curve: doc().layers[0].curve ?? null, hsl: doc().layers[0].hsl ?? null }

// Free version: the curves need Pro
L.useLicense.setState({ status: { ...L.useLicense.getState().status, pro: false } })
S.useEditor.setState({ mode: 'pro', panel: 'adjust' })
await wait(300)
res.curvesShown = !!document.querySelector('.curves-box')
const box = document.querySelector('.curves-box').getBoundingClientRect()
document.querySelector('.curves-box').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: box.x + box.width / 2, clientY: box.y + box.height / 3, pointerId: 1 }))
await wait(200)
res.curvesLockedDialog = !!L.useLicense.getState().dialog
res.curveUnchanged = doc().layers[0].curve ?? null
L.useLicense.setState({ dialog: null })

// Copy: the free version copies at most 1920 px
await A.copyToClipboard()
await wait(200)
res.copyToast = S.useEditor.getState().toasts.at(-1)?.text
const pasted = await navigator.clipboard.read().then((items) => items[0]?.getType('image/png')).catch((e) => String(e))
res.pasted = typeof pasted === 'string' ? pasted : await createImageBitmap(pasted).then((b) => b.width + 'x' + b.height)

// Arc + gradient text
A.addText()
await wait(200)
const before = { w: doc().layers.at(-1).width, h: doc().layers.at(-1).height }
A.updateText({ text: 'Happy Summer', curve: 60, gradient: true, color: '#ff2050', color2: '#2050ff', size: 160 })
await wait(300)
const tl = doc().layers.at(-1)
res.text = { before, after: { w: Math.round(tl.width), h: Math.round(tl.height) }, curve: tl.style.curve, gradient: tl.style.gradient }
A.updateText({ curve: -60 })
res.textSmile = Math.round(doc().layers.at(-1).height)

// Pro reminder after the third thing made
localStorage.removeItem('easystudio.photo.proNudge')
const u = JSON.parse(localStorage.getItem('easystudio.photo.usage') ?? '{}')
localStorage.setItem('easystudio.photo.usage', JSON.stringify({ ...u, wins: 2, done: true }))
L.noteSuccess()
res.nudgeShown = L.maybeSuggestPro()
await wait(200)
res.nudgeText = document.querySelector('.es-review strong')?.textContent
res.nudgeAgain = L.maybeSuggestPro()

// Pro window with the one-payment line
L.openProDialog()
await wait(200)
res.priceLine = document.querySelector('.es-pro-price')?.textContent
L.useLicense.setState({ dialog: null })
document.querySelector('.es-review-x')?.click()
S.useEditor.setState({ toasts: [], panel: 'props', mode: 'simple' })
A.updateText({ curve: 60 })
for (const b of document.querySelectorAll('.es-modal button')) if (/înțeles|got it/i.test(b.textContent)) b.click()
await wait(300)
clearInterval(auto)
return res
