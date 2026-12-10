# EasyStudio — documentația completă

Fișierul descrie **tot** ce face proiectul: fiecare funcție a aplicației EasyStudio Photo (cea publicată), unde stă în cod, ce e gratuit și ce e Pro, cum se testează, cum se publică și ce capcane știm. E scris ca oricine (inclusiv un asistent AI) să poată continua lucrul fără să citească tot codul.

Ultima actualizare: **10 decembrie 2026**, versiunea **EasyStudio Photo 1.5.0**.

---

## 1. Pe scurt

| | |
|---|---|
| **Ce e** | Două aplicații Windows: **EasyStudio Photo** (editor foto) și **EasyStudio Video** (editor video). |
| **Publicat** | Doar **Photo**, în Microsoft Store (Store ID `9NZ1XHJQLQMN`, din 7 octombrie 2026). Video **nu** e lansat. |
| **Ideea** | Puterea unui editor profesionist, cu simplitatea unui editor pentru oricine. Totul rulează pe placa video (GPU). |
| **Limbi** | Engleză și română (comutare din meniul Ajutor sau din ecranul de start). |
| **Bani** | Aplicația e gratuită. **Pro** e un add-on cumpărat o singură dată din Store (6,99 $), cu probă gratuită de 7 zile. Primele încasări: 11,39 $ (noiembrie 2026). |
| **Cod** | `E:\ai ul meu\EasyStudio`, pe GitHub: `bucuriftimi-debug/EasyStudio` (public, doar pentru vizualizare, vezi `LICENSE`). |
| **Regulă** | Nimic nu se instalează pe C: sau D:. Cache-urile npm, Electron și TEMP sunt mutate pe E: de `env.ps1`. |

---

## 2. Tehnologia

- **Electron 44** (fereastra Windows), **React 19 + TypeScript**, **Vite 7** prin `electron-vite`.
- **WebGL2** pentru tot ce ține de pixeli (straturi, efecte, export). Shaderele sunt în `packages/gpu`.
- **AI local:** ONNX Runtime Web pe **WebGPU**, cu rezervă pe CPU (WASM), într-un Web Worker.
- **Stare:** `zustand`. **Traduceri:** `i18next`. **Arhive proiect:** `fflate`. **PSD:** `ag-psd`. **HEIC:** `libheif-js`.
- **Ambalare:** `electron-builder`, pachet **MSIX/AppX** pentru Store (Microsoft îl semnează la publicare).
- **Monorepo npm workspaces:**

```
apps/photo      aplicația foto (publicată)
apps/video      aplicația video (nelansată)
packages/core   istoric undo/redo, geometrie, tile-uri, presetări (mărimi, formate, proporții)
packages/gpu    rendererul WebGL2: compunere straturi, moduri de amestec, ajustări, curbe, HSL, filtre
packages/draw   desenarea textului (inclusiv arc și degradeu), fonturi, stiluri de text
packages/ui     componente comune (butoane, glisoare, ferestre, culori), temă, i18n
packages/license  Free/Pro, contul, proba de 7 zile, cererea de notă, „Ce e nou”, reamintirea Pro
tools/          scripturi: teste automate, capturi Store, iconițe, lansator .bat
docs/           documentație (acest fișier, STORE.ro.md, STORE-LISTING.md, DEVELOPMENT.ro.md)
```

### Arhitectura pixelilor (Photo)
- Un **bitmap** = o imagine de bază + **tile-uri de 256×256** care o înlocuiesc pe bucăți (`state/bitmaps.ts`). Bitmapurile nu se modifică niciodată: o editare creează un bitmap nou care refolosește baza și tile-urile neatinse. Așa, un pas de undo costă doar tile-urile schimbate.
- **Documentul** (`PhotoDoc`) e o listă de straturi (de jos în sus) + dimensiuni. Operațiile pe document sunt funcții pure în `state/docOps.ts`.
- **Istoricul** (undo/redo) e în `packages/core/history.ts`; `commit()` face un pas, `beginGesture()/live()/endGesture()` fac un singur pas dintr-o tragere de glisor.
- **Rendererul** (`packages/gpu/renderer.ts`) compune straturile pe GPU: transformare, opacitate, mască, mod de amestec, efecte. Previzualizarea și exportul folosesc **același** renderer, deci ce vezi e ce exporți.

---

## 3. Ecranul de start

`components/Welcome.tsx`

- **Carduri mari:** Editează o poză · Pornește de la zero (mărimi gata setate) · Scoate fundalul · Colaj de poze · Editează mai multe poze · Deschide un proiect.
- **Recente:** ultimele fișiere deschise, cu miniaturi (golește lista cu „Golește lista”). Lista e ținută de procesul principal (`main/files.ts`).
- **Pornește de la un șablon:** 46 de șabloane (`state/templates.ts` + `templatesMore.ts` + `templatesNew.ts`), pe categorii: Rețele sociale, Miniaturi video, Afaceri, Felicitări și evenimente. **Primele 3 sunt gratuite**, restul Pro.
- **Mărimi gata făcute:** postare 1080×1080, portret 1080×1350, story 1080×1920, miniatură 1280×720, Full HD, A4 300 DPI, copertă 1640×624, wallpaper 4K (`packages/core/presets.ts`).
- **Banner de recuperare:** dacă aplicația s-a închis brusc, oferă lucrul recuperat.
- Trage o poză oriunde în fereastră sau lipește cu Ctrl+V ca s-o deschizi.

## 4. Deschiderea și salvarea fișierelor

| Ce | Detalii | Cod |
|---|---|---|
| Formate deschise | PNG, JPG, WebP, BMP, GIF, AVIF, **HEIC/HEIF** (poze iPhone), **PSD** (Pro), proiect **.esp** | `actions.openBytes`, `bitmaps.decodeImage`, `state/psd.ts`, `state/project.ts` |
| HEIC | Recunoscut după conținut (nu după nume), decodat cu `libheif-js` într-un worker (`state/heic.worker.ts`), ca fereastra să nu se blocheze. Merge și în colaj și în editarea în lot. | `bitmaps.isHeic`, `decodeHeic` |
| Proiect `.esp` | Arhivă ZIP: JSON cu straturile + PNG pentru fiecare bitmap. Păstrează tot (straturi, măști, text editabil, ajustări, curbe, HSL). | `state/project.ts` |
| PSD | Importă straturi, măști și moduri de amestec; ce nu se poate copia exact (straturi de ajustare, stiluri) e anunțat. | `state/psd.ts` |
| Mărime maximă | Limita plăcii video (de obicei 16384 px); pozele mai mari sunt micșorate la deschidere. | `gpuHost.maxImageSize` |
| Salvare automată | O copie de recuperare la câteva secunde după fiecare schimbare; ștearsă la salvare / închidere normală. | `state/files.ts`, `main/files.ts` (`autosave:*`) |
| Fișier deschis din Windows | Dublu-click pe .esp sau „Deschide cu…”; a doua pornire trimite fișierul ferestrei deja deschise. | `main/files.ts` (`fileFromArgv`) |

## 5. Export și copiere

`components/dialogs/ExportDialog.tsx`, `state/actions.ts` (`renderExport`, `exportImage`), `state/encode.ts`

- **Formate:** JPG, PNG, **WebP (Pro)**, **PDF** (o pagină; la 150 dpi, 1240×1754 px = exact A4).
- **Calitate** (pentru JPG, WebP, PDF) și **mărime:** Original, 4K, Mare 2560, HD 1920, Medie 1280, Mică 800 (pe latura lungă).
- **Estimare de mărime a fișierului** în timp real.
- Dacă poza are transparență (de ex. după scoaterea fundalului), propune singur PNG.
- **Gratuit: până la 1920 px pe latura lungă.** Mai mare = Pro.
- **Previzualizare Pro:** dacă alegi o mărime Pro, fereastra arată același detaliu exportat gratuit (1920 px) și la mărimea completă, unul lângă altul, cu butonul „Ia mărimea completă cu Pro” (`ProCompare` în `ExportDialog.tsx`).
- **Export pentru rețele sociale** (Fișier → Export pentru rețele sociale, sau butonul de partajare din fereastra de export): postare pătrată 1080×1080, portret 1080×1350, story 1080×1920, miniatură 1280×720, copertă 1640×624, deodată, într-un folder. Fiecare formă e „umplută” (taie marginile) sau „arată tot, pe o copie estompată”. Toate sunt sub limita gratuită. Cod: `state/socialPack.ts`, `SocialPackDialog.tsx`.
- **Copiază** (buton lângă Export, în fereastra de export și Ctrl+C): pune poza în clipboard-ul Windows, gata de lipit în WhatsApp, Discord, Word etc. Cu o selecție activă copiază doar selecția. **Gratuit: tot până la 1920 px.** Copierea trece prin procesul principal (`clipboard:image`, API-ul nou `clipboard.write` din Electron 44), ca să meargă și când fereastra nu are focus.

## 6. Bara de unelte (stânga)

`components/ToolRail.tsx`, opțiunile fiecărei unelte în `components/ToolOptions.tsx`, desenarea pe canvas în `components/CanvasView.tsx`

| Unealtă | Tasta | Ce face |
|---|---|---|
| **Mută** | V | Mută, scalează, rotește stratul activ; mânere pe colțuri; Shift = scalare liberă. |
| **Selecție** | M / L / W | Dreptunghi, elipsă, lasso, **baghetă magică** (toleranță, contiguu) și **obiect cu un click (AI)**. Moduri: nouă, adaugă (Shift), scade (Alt), intersecție. |
| **Decupare** | C | Proporții: liberă, originală, 1:1, 4:5, 9:16, 16:9, 3:2, 4:3, A4, **35×45 mm (buletin/pașaport)**. **Îndreaptă** (±15°) rotește poza și o mărește cât să nu rămână colțuri goale. Enter = aplică, Esc = anulează (anulează și îndreptarea). |
| **Pensulă** | B | Mărime, duritate, opacitate, netezire; presiune de la tabletă. [ și ] schimbă mărimea. Alt+click = ia culoarea. |
| **Radieră** | E | La fel ca pensula; pe o mască, radiera arată ce era ascuns. |
| **Șterge (AI)** | R | Pictezi peste un obiect și AI-ul (LaMa) îl umple cu ce e în jur. Consumă o încercare AI. |
| **Retuș** | J | **Pete:** click sau pictezi peste o pată mică → acoperită cu textura cea mai potrivită din jur, iar diferența de culoare se întinde lin peste pată (membrană), ca să urmeze umbrele (fără AI, gratuit, instant). **Ochi roșii:** faci cercul cât ochiul și dai click. Cod: `state/heal.ts`, `state/healMath.ts`. |
| **Ștampilă de clonare** | S | Alt+click pentru sursă, apoi pictezi. **Pro**, apare în modul Avansat. |
| **Umplere** | G | Găleată (toleranță, contiguu) sau degradeu liniar/radial (opțional spre transparent). |
| **Text** | T | Click pe poză = text nou. Dublu-click pe un text = editare. |
| **Forme** | U | Dreptunghi (colțuri rotunjite), elipsă, triunghi, stea, linie, săgeată; umplere și contur. |
| **Pipetă** | I | Ia o culoare din poză. |
| **Mână** | H / Space | Mișcă vederea. Rotița = zoom. |

Culori: culoarea principală și cea de fundal (X = schimbă, D = negru/alb), selector cu paletă, culori recente și pipetă.

## 7. Panourile din dreapta

### Text (`components/PropsPanel.tsx`, desenare `packages/draw/text.ts`)
- Textul, **8 stiluri rapide** (Titlu, Subtitlu, Scris de mână, Neon, Contur, Etichetă, Clasic, Meme), font (fonturile incluse + fonturile Windows), mărime, grosime, italic, MAJUSCULE, aliniere, culoare, spațiere între rânduri și litere.
- **Degradeu:** culoarea de sus și cea de jos.
- **Arc:** curbură de la −100 (zâmbet) la 100 (curcubeu); fiecare rând stă pe arcul lui, cu același centru.
- **Contur**, **umbră**, **fundal** (culoare, colțuri, spațiere).
- Textul rămâne editabil oricând; se desenează la orice mărime, deci rămâne clar.

### Ajustări (`components/AdjustPanel.tsx`, shader `packages/gpu/shaders.ts` → `FS_COLOR`)
- **Auto:** nivele + balans de alb calculate dintr-o copie mică a stratului.
- **Lumină:** expunere*, luminozitate, contrast, lumini, umbre.
- **Culoare:** temperatură, nuanță*, saturație, vibrance*, rotire nuanță*.
- **Efecte:** claritate*, clarificare, blur, vignetă, granulație*, estompare*.
- (*) = doar în modul **Avansat**.
- **Curbe** (Avansat, **Pro**): pentru toate canalele (RGB) sau separat pentru R, G, B, peste histograma stratului. Tragi de linie, click adaugă un punct, dublu-click îl șterge. Curbă netedă fără depășiri (monotonă); shaderul primește 4 × 17 eșantioane. Cod: `CurvesEditor.tsx`, `gpu/effects.ts` (`curveValue`, `curveSamples`), câmpurile `curve` și `curveChannels` ale stratului.
- **Culoare cu culoare (HSL)** (Avansat, **Pro**): 8 benzi (roșii, portocalii, galbene, verzi, turcoaz, albastre, mov, magenta), fiecare cu nuanță, saturație, luminozitate. Între două benzi setările se amestecă liniar; griurile nu sunt atinse.
- Toate sunt nedistructive (setări pe strat) și se văd live.

### Filtre (`components/FiltersPanel.tsx`, `gpu/effects.ts` → `LOOKS`)
12 filtre dintr-un click, cu miniaturi făcute din poza ta și intensitate: Vivid, Cald, Rece, Oră de aur, Mat, Film, Teal & Orange, Dramatic, Vintage, Alb-negru, Noir, Sepia.

### Straturi (`components/LayersPanel.tsx`)
Adaugă, șterge, duplică, reordonează (trage), ascunde, redenumește, opacitate, **moduri de amestec** (Avansat), **măști** (adaugă, editează cu pensula/radiera, aplică, șterge).

### Istoric (`components/HistoryPanel.tsx`)
Fiecare pas cu numele lui; click pe un pas = te întorci acolo. Undo/redo nelimitat.

## 8. Meniul AI

`components/TopBar.tsx` → `AiMenu`; logica în `state/ai.ts`, `state/backdrop.ts`, `state/retouch.ts`; modelele în `ai/models.ts`, rulate de `ai/ai.worker.ts`

| Funcție | Model | Note |
|---|---|---|
| **Scoate fundalul** | IS-Net (Apache-2.0) | Rezultatul e o **mască** pe strat, care se poate corecta cu pensula/radiera. |
| **Rafinează marginile decupajului** | fără model (filtru ghidat) | Marginea măștii urmează părul și detaliile din poză (guided filter), se poate muta spre interior / exterior și înmuia. Cod: `state/matteMath.ts`, `state/refine.ts`, `RefineDialog.tsx`. |
| **Schimbă fundalul** | IS-Net (doar dacă nu e deja decupat) | Transparent, culoare, degradeu, imaginea ta (acoperă tot) sau **estompare** a fundalului original (fără halou: se estompează doar fundalul, apoi se renormalizează). Opțional **umbră fină** și **contur de autocolant**. Fundalul nou stă pe straturi separate (id-uri `backdrop-…`), înlocuite la fiecare aplicare. Cod: `state/backdrop.ts`, `BackgroundDialog.tsx`. |
| **Selectează subiectul** | IS-Net | Devine selecție. |
| **Selectează un obiect (click)** | MobileSAM | Poza se analizează o dată (o încercare AI), apoi fiecare click e instant. |
| **Șterge obiecte** | LaMa | Pictezi peste (unealta R) sau ștergi selecția. |
| **Retușare portret** | IS-Net + matematică | Netezește pielea, păstrează ochii, buzele și părul clare. Intensitate reglabilă. |
| **Albește dinții** | fără model | Pe selecție (selectezi dinții cu „Selectează un obiect”). |
| **Mărește 2× / 4×** | Real-ESRGAN (BSD-3) | Păstrează transparența; textul și formele rămân clare. |

- Modelele se descarcă **o singură dată**, la prima folosire, de pe `huggingface.co`, cu întrebare înainte (se arată mărimea) și bară de progres. Stau în folderul de date al aplicației.
- **Gratuit: 3 folosiri AI pe zi** (se resetează a doua zi), afișate sus în meniul AI („Gratuit azi: îți mai rămân 2 din 3”). Pro: nelimitat. Contorul e în `packages/license` (`canUseFree`, `spendFreeUse`).
- **Raportează o problemă cu rezultatele AI…** (cerut de politica Store 11.16).

### Asistentul AI opțional (`state/assistant.ts`, `components/AssistantBar.tsx`, `main/aiCloud.ts`)
- Oprit implicit. Se pornește din **Setări AI**: Ollama (local, gratuit) sau Claude / ChatGPT / Gemini cu cheia proprie a utilizatorului.
- **Cere (Ctrl+K):** scrii ce vrei („fă-o mai caldă și decupeaz-o pătrat”). Modelul răspunde cu acțiuni dintr-o listă fixă (ajustări, filtru, decupare, rotire, oglindire, redimensionare, text, auto, scoate fundalul, mărește). Le vezi ca previzualizare, iar la Aplică devin un singur pas de undo.
- **Sugerează îmbunătățiri:** modelul se uită la o copie mică a pozei (dacă e permis) și propune.
- **Generează în selecție:** doar OpenAI sau Gemini; trimite poza și selecția.
- Cheile sunt criptate cu Windows (DPAPI, `safeStorage`) și nu ajung niciodată în pagină.

## 9. Colaj, editare în lot

- **Colaj** (`state/collage.ts`, `CollageDialog.tsx`): 9 aranjamente, 4 forme (pătrat, portret, story, lat), spațiu, colțuri rotunjite, culoare de fundal. Fiecare poză devine un strat care **păstrează poza întreagă** (câmpul `cell`): în panoul **Poză** o mărești și o muți în celulă, o înlocuiești sau o schimbi cu alta; cu unealta Mută, tragi o poză peste alta ca să le schimbi. **Gratuit până la 4 poze**, 5/6/9 = Pro.
- **Editează mai multe poze** (`state/batch.ts`, `BatchDialog.tsx`): **Previzualizare** pe prima poză înainte de pornire; același filtru, corectare automată, mărime, format (inclusiv PDF), sufix la nume, **text pe poze (watermark)** și **scoaterea fundalului cu AI** (transparent, alb sau o culoare; **Pro**). Are rendererul GPU propriu, deci nu atinge documentul deschis. Se poate opri oricând. **Gratuit: 3 poze odată.**

## 10. Meniurile de sus

- **Fișier:** Nou (Ctrl+N), Deschide (Ctrl+O), Colaj, Mai multe poze, Recente, Salvează (Ctrl+S), Salvează ca, Exportă (Ctrl+Shift+E), Închide.
- **Editare:** Undo (Ctrl+Z), Redo (Ctrl+Shift+Z / Ctrl+Y), Copiază (Ctrl+C), Lipește (Ctrl+V), Șterge zona (Del), Umple cu culoarea (Shift+F5), Copiază/Taie în strat nou (Ctrl+J / Ctrl+Shift+J).
- **Selecție:** Tot (Ctrl+A), Deselectează (Ctrl+D), Inversează (Ctrl+Shift+I), Estompează/Mărește/Micșorează marginea, Decupează la selecție.
- **Imagine:** Redimensionează, Mărimea pânzei, Decupează, Îndreaptă, Rotește 90°, Oglindește.
- **Strat:** Adaugă imagine, Adaugă text, Strat nou, Duplică, Șterge, Sus/Jos, Rasterizează, Mască (adaugă/arată/aplică/șterge).
- **Vizualizare:** Zoom +/−, Potrivește (Ctrl+0), 100 % (Ctrl+1), **Înainte/După** (ține apăsat `\`).
- **Ajutor:** Arată sfaturile, Scurtături, Limba, Politica de confidențialitate, Termeni, Raportează o problemă, Despre.
- **Bara de sus:** Simplu / Avansat, Undo/Redo, **Copiază**, **Exportă**, butonul **Pro** (sau „Pro” discret dacă e cumpărat), **Contul meu**.

## 11. Free și Pro

Reguli în `apps/photo/src/renderer/src/state/pro.ts`; mecanismul în `packages/license`.

| | Gratuit | Pro |
|---|---|---|
| Editare | toate uneltele de bază, straturi, text, filtre, ajustări | + curbe și HSL, ștampila de clonare |
| AI | 3 folosiri pe zi | nelimitat |
| Șabloane | primele 3 | toate 46 |
| Colaj | până la 4 poze | 5, 6, 9 poze |
| Editare în lot | 3 poze odată, fără scoaterea fundalului | nelimitat, cu scoaterea fundalului |
| Export / copiere | până la 1920 px, JPG/PNG/PDF | rezoluție completă (până la 16384 px), WebP |
| Fișiere | — | import PSD |

- **Cum se verifică Pro:** add-on „Durable” cu ID-ul `pro` în Microsoft Store. Aplicația întreabă Windows prin `StoreHelper.exe` (`tools/store-helper/StoreHelper.cs`, .NET, `Windows.Services.Store`). Ultima stare Pro se ține 30 de zile, ca să meargă fără internet.
- **Proba de 7 zile:** o dată pe aplicație și calculator (`startTrial`, în `localStorage`).
- **Fereastra Pro:** lista beneficiilor, **prețul ca „o singură plată, al tău pentru totdeauna, fără abonament”**, butonul de cumpărare (deschide fereastra de plată a Store-ului), proba gratuită, link-uri legale.
- **Reamintirea Pro** (`ProNudge`, `engage.tsx`): un card mic în colț, doar pentru utilizatorii gratuiți, după fiecare al 3-lea export, cel mult o dată la 5 zile, de maximum 6 ori, și niciodată în același timp cu cererea de notă.
- **Cererea de notă în Store:** după cel puțin 2 zile, 3 porniri și 2 exporturi, cel mult o dată la 14 zile, niciodată după un răspuns.
- **„Ce e nou”:** o fereastră o singură dată după fiecare actualizare (`whatsNew()` în `pro.ts`, textele `news.*`).
- **`--license pro|free`** forțează starea doar împreună cu `--selftest` (pentru teste), ca să nu se poată debloca Pro din codul public.

## 12. Moduri, limbă, ajutor

- **Simplu / Avansat:** Avansat arată glisoarele în plus, curbele, HSL-ul, modurile de amestec și ștampila.
- **Limba:** engleză / română (`locales/en.json`, `ro.json`; testul `locales.test.ts` verifică să aibă aceleași chei).
- **Sfaturi la prima pornire** (`components/Tour.tsx`), **scurtături** în fereastra Despre.

## 13. Date și confidențialitate

- Nimic nu pleacă la noi: fără conturi, analiză sau reclame. Detalii în `PRIVACY.md` (EN + RO), link în aplicație (Ajutor) și în Store.
- Internet doar pentru: modelele AI (huggingface.co), asistentul opțional (furnizorul ales), verificarea Pro (Store), link-uri.
- Datele locale: setări, recente, copia de recuperare, modelele, starea Pro, contoare simple (porniri, exporturi, probă, încercări AI azi, ultima versiune văzută, reamintirea Pro).

## 14. Procesul principal (Electron)

`apps/photo/src/main/`

- `index.ts`: fereastra, protocolul `app://photo/…` (pagina, modelele, imaginea de test), salvarea fișierelor (`file:save`), clipboard (`clipboard:image`), modelele (`model:has`, `model:ensure`, doar de pe huggingface.co), `--selftest`, link-urile externe în browser.
- `files.ts`: recente, citirea fișierelor permise, alegerea mai multor poze / a unui folder, salvarea automată și recuperarea.
- `aiCloud.ts`: cheile criptate și cererile către Claude / OpenAI / Gemini / Ollama.
- `lang.ts`: textele dialogurilor native în limba aleasă.
- Licența: `packages/license/src/main.ts` (`license:status`, `license:buy`, `license:review`).

## 15. Cum se lucrează

```powershell
. .\env.ps1                 # mereu înainte de npm (cache-urile pe E:)
npm run photo:dev           # dezvoltare cu reîncărcare
npm run photo:build         # construiește în apps/photo/out
npm run photo:store         # pachetul pentru Store: dist\photo\EasyStudio Photo <versiune>.appx
npm test                    # testele unitare (vitest)
npm run typecheck           # verificarea de tipuri pentru ambele aplicații
```

- **Lansatorul** `Porneste-Photo.bat` (→ `tools/porneste.cmd`) merge pe orice PC: descarcă Node portabil, bibliotecile și Electron în folderul proiectului, construiește și pornește. Pornit așa, aplicația e mereu varianta gratuită.
- **npm 12** nu rulează scripturile de instalare: după un `npm install` curat, `node node_modules\electron\install.js`.
- Versiunea se schimbă în `apps/photo/package.json`; manifestul Store primește `X.Y.Z.0`.

## 16. Teste

- **Unitare** (`npm test`): istoric, geometrie, tile-uri, umplere, operații pe document (inclusiv îndreptarea), retuș (pete, ochi roșii), PDF, curbe, HSL, reamintirea Pro, traduceri.
- **Automate în aplicația reală:** `node_modules\electron\dist\electron.exe apps\photo --selftest [--license pro|free] [--selftest-image <fișier>] --selftest-script <script> [--selftest-shot <png>] [--selftest-size LxH]`.

| Script | Ce verifică |
|---|---|
| (fără script) | pornirea și crearea unui document |
| `tools/selftest-pro-photo.js` | regulile Free/Pro |
| `tools/selftest-collage.js` | colajul |
| `tools/selftest-retouch.js` | retușarea portretului, albirea (`--selftest-image .cache\testimg\photo.png`) |
| `tools/selftest-batch.js` | editarea în lot (folderul `.cache\tmp\batch-out` trebuie să existe) |
| `tools/selftest-engage.js` | proba Pro, cererea de notă, „Ce e nou” |
| `tools/selftest-f5.js` | PSD, șabloane, recente, salvare automată, română (`--selftest-image .cache\testimg\test.psd`) |
| `tools/selftest-photo-13.js` | HEIC, schimbarea fundalului, retuș, îndreptare, PDF, lot cu fundal și watermark (`--selftest-image .cache\testimg\example.heic`, folderul `.cache\tmp\v13-out`) |
| `tools/selftest-photo-15.js` | șabloanele noi, HEIC în worker, rafinarea marginilor, curbe pe canale + histogramă, text în arc pe 2 rânduri, colajul editabil, contorul AI, comparația gratuit/Pro, previzualizarea la lot, exportul pentru rețele (`--license free --selftest-image .cache\testimg\example.heic`, folderul `.cache\tmp\v15-out`) |
| `tools/selftest-photo-14.js` | curbe, HSL, text în arc și degradeu, copiere cu limita gratuită, reamintirea Pro, prețul în fereastra Pro |

- Același lucru merge și pe aplicația împachetată: `dist\photo\win-unpacked\EasyStudio Photo.exe --selftest …`.

## 17. Publicarea în Store

Ghidul complet: `docs/STORE.ro.md`. Textele listării (EN + RO, fără nume de alte produse): `docs/STORE-LISTING.md`.

1. `npm run photo:store` → `dist\photo\EasyStudio Photo <versiune>.appx`.
2. Partner Center → EasyStudio Photo → **Update** → Packages: încarci pachetul nou, ștergi pe cel vechi.
3. Store listings (EN, RO): What's new, descriere, funcții; capturile din `.cache\store-shots\` (`node tools\store-shots.cjs photo`).
4. Submit. Verificarea durează 1–3 zile.

**Lecții de la certificare:**
- Iconițele pachetului trebuie să fie ale noastre (`apps/*/build/appx`, `tools/make-appx-assets.ps1`), nu cele Electron (politica 10.1.1.11).
- Pe capturi, în texte și în termenii de căutare: **niciun nume de alt produs** (10.1.1.3, 10.1.3).
- Descrierea trebuie să spună clar ce e gratuit, ce e Pro, prețul și proba (10.8.4, ADA 5e).
- AI-ul generativ se anunță în descriere și în Partner Center, iar aplicația are „Raportează o problemă” (11.16).

## 18. Capcane cunoscute

- În Bash, heredoc-urile și `node -e` strică `\\`, `${}` și backtick-urile: scrie scripturile `.cjs` cu Write sau folosește Edit.
- PowerShell 5.1 scrie fișierele în ANSI: nu edita surse cu `Set-Content`.
- Electron 44 a schimbat API-ul de clipboard: `clipboard.write([new ClipboardItem({...})])`, nu `writeImage`.
- Pe GTX 1650, MODNet pe WebGPU dă măști greșite (de aceea Video folosește IS-Net).
- Testele de lot salvează doar într-un folder care există deja.
- `.bat`/`.cmd` trebuie să rămână CRLF (`.gitattributes`: `-text`).
- HEIC folosește un decodor HEVC open-source (libheif/libde265, LGPL); HEVC e acoperit de brevete.

## 19. Istoricul versiunilor (Photo)

| Versiune | Ce a adus |
|---|---|
| 1.0 | Editorul: straturi, unelte, ajustări, filtre, AI local, asistent opțional, export, proiecte. |
| 1.1 | Free/Pro, contul, termeni și confidențialitate, pachet pentru Store. |
| 1.2 | 20 de șabloane noi, colaj, retușare portret, albirea dinților, editare în lot, probă Pro 7 zile, cererea de notă, „Ce e nou”. **Prima versiune publicată** (după repararea iconițelor și a capturilor). |
| 1.3 | Schimbarea fundalului (culoare, degradeu, imagine, estompare, umbră, contur), fundal scos în lot, unealta Retuș (pete, ochi roșii), îndreptare, HEIC, export PDF, watermark în lot, decupare 35×45. **Nu a fost trimisă în Store** (intră în 1.4). |
| 1.5 | 20 de șabloane noi (46 în total), rafinarea marginilor decupajului, export pentru rețele sociale, colaj editabil (zoom, mutare, schimbare prin tragere, înlocuire), comparația gratuit/Pro la export, contorul AI în meniu, previzualizare la editarea în lot, curbe pe canale R/G/B cu histogramă, text în arc pe mai multe rânduri, retuș de pete mai fin, HEIC într-un worker. |
| 1.4 | Curbe și HSL, text în arc și în degradeu, butonul Copiază, fereastra Pro mai clară (o singură plată, fără abonament), reamintirea Pro discretă. Copierea respectă limita gratuită de 1920 px. |

## 20. EasyStudio Video (nelansat)

Același monorepo (`apps/video`), aceeași bază (`gpu`, `draw`, `ui`, `license`). Are cronologie cu piste, tăiere, tranziții, titluri, muzică, filtre, export MP4/WebM până la 4K prin WebCodecs, subtitrări automate (Whisper), tăierea pauzelor, keyframes și animații, scoaterea fundalului din video (IS-Net). Pachetul `dist\video\EasyStudio Video 1.2.0.appx` și textele de listare există, dar aplicația nu a fost trimisă. Planul și detaliile: `docs/PLAN-VIDEO.md`, `docs/DEVELOPMENT.ro.md`.
