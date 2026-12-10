import { bokeh, dots, frame, glow, gradient, layered, rays, solid, stripes, type Template } from './templateKit'

/** The designs added in 1.5 (all Pro). Texts are i18n keys under `tpl.`. */
export const NEW_TEMPLATES: Template[] = [
  /* ------------------------------ social ------------------------------ */
  {
    id: 'recipe',
    category: 'social',
    w: 1080,
    h: 1350,
    background: layered(solid('#fff7ed'), dots('rgba(234,88,12,0.08)', 40, 4)),
    items: [
      { kind: 'shape', name: 'Plate', shape: { kind: 'ellipse', fill: '#ffffff', stroke: '#fed7aa', strokeWidth: 14 }, x: 290, y: 120, w: 500, h: 500 },
      { kind: 'shape', name: 'Food', shape: { kind: 'ellipse', fill: '#f97316' }, x: 400, y: 230, w: 280, h: 280, opacity: 85 },
      { kind: 'text', text: 'tpl.recipeTitle', size: 110, style: { font: 'Playfair Display', weight: 700, color: '#7c2d12' }, cx: 540, cy: 760 },
      { kind: 'text', text: 'tpl.recipeTime', size: 44, preset: 'styleLabel', style: { bgColor: '#ea580c' }, cx: 540, cy: 900 },
      { kind: 'text', text: 'tpl.recipeSteps', size: 40, style: { font: 'Poppins', weight: 400, color: '#7c2d12', lineHeight: 1.5 }, cx: 540, cy: 1110 }
    ]
  },
  {
    id: 'quoteBold',
    category: 'social',
    w: 1080,
    h: 1080,
    background: layered(solid('#111827'), glow(0.85, 0.1, 0.6, 'rgba(250,204,21,0.25)')),
    items: [
      { kind: 'text', text: '“', size: 360, style: { font: 'Playfair Display', weight: 700, color: '#facc15' }, cx: 200, cy: 260 },
      { kind: 'text', text: 'tpl.boldQuote', size: 96, style: { font: 'Montserrat', weight: 900, color: '#ffffff', align: 'left', lineHeight: 1.1 }, cx: 540, cy: 540, maxW: 860 },
      { kind: 'shape', name: 'Line', shape: { kind: 'rect', fill: '#facc15' }, x: 110, y: 790, w: 160, h: 10 },
      { kind: 'text', text: 'tpl.quoteAuthor', size: 42, style: { font: 'Poppins', weight: 400, color: '#d1d5db', align: 'left' }, cx: 330, cy: 860 }
    ]
  },
  {
    id: 'beforeAfter',
    category: 'social',
    w: 1080,
    h: 1080,
    background: (ctx, w, h) => {
      ctx.fillStyle = '#9ca3af'
      ctx.fillRect(0, 0, w / 2, h)
      ctx.fillStyle = '#60a5fa'
      ctx.fillRect(w / 2, 0, w / 2, h)
    },
    items: [
      { kind: 'shape', name: 'Divider', shape: { kind: 'rect', fill: '#ffffff' }, x: 534, y: 0, w: 12, h: 1080 },
      { kind: 'text', text: 'tpl.before', size: 60, preset: 'styleLabel', style: { bgColor: '#111827' }, cx: 270, cy: 980 },
      { kind: 'text', text: 'tpl.after', size: 60, preset: 'styleLabel', style: { bgColor: '#2563eb' }, cx: 810, cy: 980 },
      { kind: 'text', text: 'tpl.baHint', size: 34, style: { font: 'Poppins', weight: 700, color: '#ffffff', shadowColor: '#000000', shadowBlur: 10 }, cx: 540, cy: 90 }
    ]
  },
  {
    id: 'workout',
    category: 'social',
    w: 1080,
    h: 1350,
    background: layered(gradient('diag', '#0f172a', '#1e1b4b'), stripes('rgba(163,230,53,0.08)', 80, 24)),
    items: [
      { kind: 'text', text: 'tpl.workTitle', size: 180, style: { font: 'Anton', weight: 400, color: '#a3e635', uppercase: true }, cx: 540, cy: 260 },
      ...[0, 1, 2, 3].flatMap((i) => [
        { kind: 'shape' as const, name: 'Row', shape: { kind: 'rect' as const, fill: 'rgba(255,255,255,0.08)', radius: 22 }, x: 120, y: 440 + i * 190, w: 840, h: 150 },
        { kind: 'text' as const, text: `tpl.work${i + 1}`, size: 54, style: { font: 'Montserrat', weight: 900, color: '#ffffff', align: 'left' as const }, cx: 520, cy: 515 + i * 190, maxW: 700 }
      ]),
      { kind: 'text', text: 'tpl.workEnd', size: 42, preset: 'styleLabel', style: { bgColor: '#65a30d' }, cx: 540, cy: 1250 }
    ]
  },
  {
    id: 'newPost',
    category: 'social',
    w: 1080,
    h: 1920,
    background: layered(gradient('down', '#ff9a8b', '#ff6a88', '#ff99ac'), bokeh(['#ffffff'], 30, 6, 22, 0.4)),
    items: [
      { kind: 'text', text: 'tpl.newPostTop', size: 64, preset: 'styleSubtitle', cx: 540, cy: 700 },
      { kind: 'text', text: 'tpl.newPostTitle', size: 220, preset: 'styleTitle', cx: 540, cy: 920 },
      { kind: 'shape', name: 'Button', shape: { kind: 'rect', fill: '#ffffff', radius: 60 }, x: 290, y: 1180, w: 500, h: 120 },
      { kind: 'text', text: 'tpl.newPostCta', size: 50, style: { font: 'Montserrat', weight: 900, color: '#ff6a88' }, cx: 540, cy: 1240 }
    ]
  },

  /* ------------------------------ video ------------------------------ */
  {
    id: 'vlog',
    category: 'video',
    w: 1280,
    h: 720,
    background: layered(gradient('diag', '#fde68a', '#f59e0b', '#ef4444'), glow(0.2, 0.2, 0.5, 'rgba(255,255,255,0.35)')),
    items: [
      { kind: 'text', text: 'tpl.vlogTop', size: 56, preset: 'styleLabel', style: { bgColor: '#111827' }, cx: 260, cy: 130 },
      { kind: 'text', text: 'tpl.vlogTitle', size: 150, preset: 'styleMeme', style: { color: '#ffffff' }, cx: 520, cy: 380, rot: -4, maxW: 900 },
      { kind: 'shape', name: 'Pin', shape: { kind: 'ellipse', fill: '#111827', stroke: '#ffffff', strokeWidth: 12 }, x: 1000, y: 400, w: 200, h: 200 },
      { kind: 'text', text: 'tpl.vlogDay', size: 46, style: { font: 'Montserrat', weight: 900, color: '#ffffff' }, cx: 1100, cy: 500 }
    ]
  },
  {
    id: 'top10',
    category: 'video',
    w: 1280,
    h: 720,
    background: layered(solid('#0b0b12'), rays('rgba(147,51,234,0.18)', 20, 0.25, 0.5)),
    items: [
      { kind: 'text', text: 'TOP', size: 120, style: { font: 'Anton', weight: 400, color: '#ffffff' }, cx: 320, cy: 210 },
      { kind: 'text', text: '10', size: 330, style: { font: 'Anton', weight: 400, color: '#a855f7', strokeColor: '#ffffff', strokeWidth: 8 }, cx: 320, cy: 470 },
      { kind: 'text', text: 'tpl.topTitle', size: 92, style: { font: 'Montserrat', weight: 900, color: '#ffffff', align: 'left', uppercase: true }, cx: 870, cy: 360, maxW: 680 }
    ]
  },
  {
    id: 'review',
    category: 'video',
    w: 1280,
    h: 720,
    background: layered(gradient('across', '#e0f2fe', '#ffffff'), dots('rgba(2,132,199,0.12)', 44, 4)),
    items: [
      { kind: 'shape', name: 'Box', shape: { kind: 'rect', fill: '#0284c7', radius: 40 }, x: 820, y: 140, w: 380, h: 440, rot: -5 },
      { kind: 'text', text: '?', size: 280, style: { font: 'Anton', weight: 400, color: '#ffffff' }, cx: 1010, cy: 360, rot: -5 },
      { kind: 'text', text: 'tpl.reviewTitle', size: 110, style: { font: 'Montserrat', weight: 900, color: '#0f172a', align: 'left' }, cx: 400, cy: 320, maxW: 680 },
      ...[0, 1, 2, 3, 4].map((i) => ({ kind: 'shape' as const, name: 'Star', shape: { kind: 'star' as const, fill: i < 4 ? '#f59e0b' : '#cbd5e1' }, x: 80 + i * 110, y: 500, w: 90, h: 90 }))
    ]
  },
  {
    id: 'startingSoon',
    category: 'video',
    w: 1920,
    h: 1080,
    background: layered(gradient('diag', '#0f0c29', '#302b63', '#24243e'), bokeh(['#7b6bff', '#ec4899', '#22d3ee'], 40, 10, 60, 0.35)),
    items: [
      { kind: 'text', text: 'tpl.soonTitle', size: 170, preset: 'styleNeon', style: { shadowColor: '#7b6bff' }, cx: 960, cy: 460 },
      { kind: 'text', text: 'tpl.soonSub', size: 64, preset: 'styleSubtitle', cx: 960, cy: 660 },
      { kind: 'shape', name: 'Bar', shape: { kind: 'rect', fill: 'rgba(255,255,255,0.15)', radius: 20 }, x: 560, y: 800, w: 800, h: 40 },
      { kind: 'shape', name: 'Progress', shape: { kind: 'rect', fill: '#7b6bff', radius: 20 }, x: 560, y: 800, w: 480, h: 40 }
    ]
  },
  {
    id: 'channelBanner',
    category: 'video',
    w: 2560,
    h: 1440,
    background: layered(gradient('across', '#1e3a8a', '#7c3aed', '#db2777'), glow(0.5, 0.5, 0.35, 'rgba(255,255,255,0.18)')),
    items: [
      { kind: 'text', text: 'tpl.bannerName', size: 170, preset: 'styleTitle', cx: 1280, cy: 650 },
      { kind: 'text', text: 'tpl.bannerSub', size: 64, preset: 'styleSubtitle', cx: 1280, cy: 830 }
    ]
  },

  /* ------------------------------ business ------------------------------ */
  {
    id: 'flyer',
    category: 'business',
    w: 1240,
    h: 1754,
    background: layered(solid('#fef3c7'), stripes('rgba(217,119,6,0.08)', 60, 20)),
    items: [
      { kind: 'shape', name: 'Badge', shape: { kind: 'star', fill: '#dc2626' }, x: 820, y: 120, w: 330, h: 330, rot: 12 },
      { kind: 'text', text: '-30%', size: 100, style: { font: 'Anton', weight: 400, color: '#ffffff' }, cx: 985, cy: 290, rot: 12 },
      { kind: 'text', text: 'tpl.flyerTitle', size: 170, style: { font: 'Anton', weight: 400, color: '#7c2d12', uppercase: true, lineHeight: 1 }, cx: 520, cy: 640, maxW: 1000 },
      { kind: 'text', text: 'tpl.flyerSub', size: 60, style: { font: 'Poppins', weight: 700, color: '#92400e' }, cx: 620, cy: 1000 },
      { kind: 'shape', name: 'Strip', shape: { kind: 'rect', fill: '#7c2d12' }, x: 0, y: 1420, w: 1240, h: 334 },
      { kind: 'text', text: 'tpl.flyerWhere', size: 52, style: { font: 'Poppins', weight: 700, color: '#ffffff' }, cx: 620, cy: 1590 }
    ]
  },
  {
    id: 'justListed',
    category: 'business',
    w: 1080,
    h: 1080,
    background: layered(solid('#f8fafc'), frame('#0f766e', 40, 10)),
    items: [
      { kind: 'shape', name: 'Roof', shape: { kind: 'triangle', fill: '#0f766e' }, x: 340, y: 150, w: 400, h: 200 },
      { kind: 'shape', name: 'House', shape: { kind: 'rect', fill: '#14b8a6' }, x: 390, y: 340, w: 300, h: 230 },
      { kind: 'shape', name: 'Door', shape: { kind: 'rect', fill: '#ffffff', radius: 8 }, x: 505, y: 440, w: 70, h: 130 },
      { kind: 'text', text: 'tpl.listedTitle', size: 120, style: { font: 'Montserrat', weight: 900, color: '#0f172a', uppercase: true }, cx: 540, cy: 700 },
      { kind: 'text', text: 'tpl.listedInfo', size: 44, style: { font: 'Poppins', weight: 400, color: '#334155' }, cx: 540, cy: 830 },
      { kind: 'text', text: 'tpl.listedPrice', size: 60, preset: 'styleLabel', style: { bgColor: '#0f766e' }, cx: 540, cy: 940 }
    ]
  },
  {
    id: 'priceList',
    category: 'business',
    w: 1080,
    h: 1350,
    background: layered(solid('#fdf2f8'), glow(0.9, 0.05, 0.5, 'rgba(236,72,153,0.2)')),
    items: [
      { kind: 'text', text: 'tpl.priceTitle', size: 110, style: { font: 'Playfair Display', weight: 700, color: '#831843' }, cx: 540, cy: 200 },
      ...[0, 1, 2, 3, 4].flatMap((i) => [
        { kind: 'text' as const, text: `tpl.priceItem${i + 1}`, size: 48, style: { font: 'Poppins', weight: 700, color: '#831843', align: 'left' as const }, cx: 380, cy: 420 + i * 160, maxW: 520 },
        { kind: 'text' as const, text: `tpl.priceVal${i + 1}`, size: 48, style: { font: 'Poppins', weight: 700, color: '#db2777', align: 'right' as const }, cx: 860, cy: 420 + i * 160 },
        { kind: 'shape' as const, name: 'Line', shape: { kind: 'rect' as const, fill: 'rgba(131,24,67,0.15)' }, x: 120, y: 480 + i * 160, w: 840, h: 3 }
      ])
    ]
  },
  {
    id: 'testimonial',
    category: 'business',
    w: 1080,
    h: 1080,
    background: layered(gradient('diag', '#ecfeff', '#e0e7ff'), dots('rgba(79,70,229,0.08)', 36, 3)),
    items: [
      { kind: 'shape', name: 'Card', shape: { kind: 'rect', fill: '#ffffff', radius: 40 }, x: 110, y: 170, w: 860, h: 700 },
      ...[0, 1, 2, 3, 4].map((i) => ({ kind: 'shape' as const, name: 'Star', shape: { kind: 'star' as const, fill: '#f59e0b' }, x: 300 + i * 100, y: 240, w: 80, h: 80 })),
      { kind: 'text', text: 'tpl.testiText', size: 56, style: { font: 'Poppins', weight: 700, color: '#1e1b4b', lineHeight: 1.3 }, cx: 540, cy: 520, maxW: 760 },
      { kind: 'text', text: 'tpl.testiName', size: 40, style: { font: 'Poppins', weight: 400, color: '#4f46e5' }, cx: 540, cy: 770 }
    ]
  },
  {
    id: 'workshop',
    category: 'business',
    w: 1080,
    h: 1350,
    background: layered(gradient('down', '#0b132b', '#1c2541'), glow(0.15, 0.9, 0.6, 'rgba(91,192,190,0.3)')),
    items: [
      { kind: 'text', text: 'tpl.workshopTop', size: 46, preset: 'styleLabel', style: { bgColor: '#5bc0be' }, cx: 540, cy: 260 },
      { kind: 'text', text: 'tpl.workshopTitle', size: 120, preset: 'styleTitle', cx: 540, cy: 520, maxW: 900 },
      { kind: 'text', text: 'tpl.workshopWhen', size: 52, style: { font: 'Poppins', weight: 700, color: '#5bc0be' }, cx: 540, cy: 820 },
      { kind: 'shape', name: 'Button', shape: { kind: 'rect', fill: '#5bc0be', radius: 50 }, x: 290, y: 1000, w: 500, h: 110 },
      { kind: 'text', text: 'tpl.workshopCta', size: 46, style: { font: 'Montserrat', weight: 900, color: '#0b132b' }, cx: 540, cy: 1055 }
    ]
  },

  /* ------------------------------ cards ------------------------------ */
  {
    id: 'baby',
    category: 'cards',
    w: 1500,
    h: 1050,
    background: layered(gradient('down', '#e0f2fe', '#fce7f3'), bokeh(['#93c5fd', '#f9a8d4', '#fde68a'], 34, 8, 30, 0.5)),
    items: [
      { kind: 'text', text: 'tpl.babyTitle', size: 150, preset: 'styleHand', style: { color: '#1d4ed8', shadowBlur: 0, shadowY: 0 }, cx: 750, cy: 420 },
      { kind: 'text', text: 'tpl.babyInfo', size: 54, style: { font: 'Poppins', weight: 400, color: '#334155' }, cx: 750, cy: 640 },
      { kind: 'shape', name: 'Heart', shape: { kind: 'star', fill: '#f472b6' }, x: 700, y: 760, w: 100, h: 100 }
    ]
  },
  {
    id: 'graduation',
    category: 'cards',
    w: 1500,
    h: 1050,
    background: layered(solid('#111827'), glow(0.5, 0.3, 0.5, 'rgba(234,179,8,0.25)'), frame('#eab308', 40, 6)),
    items: [
      { kind: 'shape', name: 'Cap', shape: { kind: 'rect', fill: '#eab308' }, x: 620, y: 150, w: 260, h: 60, rot: -8 },
      { kind: 'text', text: 'tpl.gradTitle', size: 130, style: { font: 'Playfair Display', weight: 700, color: '#fde68a' }, cx: 750, cy: 450 },
      { kind: 'text', text: 'tpl.gradName', size: 70, style: { font: 'Montserrat', weight: 700, color: '#ffffff' }, cx: 750, cy: 640 },
      { kind: 'text', text: 'tpl.gradYear', size: 50, preset: 'styleLabel', style: { bgColor: '#a16207' }, cx: 750, cy: 800 }
    ]
  },
  {
    id: 'valentine',
    category: 'cards',
    w: 1080,
    h: 1080,
    background: layered(gradient('diag', '#ff758c', '#ff7eb3'), bokeh(['#ffffff', '#ffe4e6'], 28, 8, 26, 0.45)),
    items: [
      { kind: 'text', text: '♥', size: 420, style: { font: 'Montserrat', weight: 900, color: '#ffffff' }, cx: 540, cy: 400 },
      { kind: 'text', text: 'tpl.valTitle', size: 110, preset: 'styleHand', style: { color: '#ffffff' }, cx: 540, cy: 760 },
      { kind: 'text', text: 'tpl.valSub', size: 42, preset: 'styleSubtitle', cx: 540, cy: 900 }
    ]
  },
  {
    id: 'newYear',
    category: 'cards',
    w: 1500,
    h: 1050,
    background: layered(gradient('down', '#020617', '#1e1b4b'), bokeh(['#fde68a', '#f472b6', '#67e8f9'], 60, 3, 14, 0.8), rays('rgba(253,230,138,0.06)', 24, 0.5, 0.35)),
    items: [
      { kind: 'text', text: 'tpl.nyTitle', size: 140, preset: 'styleNeon', style: { shadowColor: '#fbbf24', color: '#fff7d6' }, cx: 750, cy: 380 },
      { kind: 'text', text: '2027', size: 230, style: { font: 'Anton', weight: 400, color: '#fbbf24', gradient: true, color2: '#f472b6' }, cx: 750, cy: 640 },
      { kind: 'text', text: 'tpl.nySub', size: 50, preset: 'styleSubtitle', cx: 750, cy: 880 }
    ]
  },
  {
    id: 'thankCustomer',
    category: 'cards',
    w: 1080,
    h: 1080,
    background: layered(solid('#fafaf9'), frame('#a8a29e', 50, 3)),
    items: [
      { kind: 'text', text: 'tpl.thankTitle', size: 130, style: { font: 'Playfair Display', weight: 700, color: '#44403c', curve: 30 }, cx: 540, cy: 430 },
      { kind: 'text', text: 'tpl.thankSub', size: 44, style: { font: 'Poppins', weight: 400, color: '#78716c', lineHeight: 1.4 }, cx: 540, cy: 680, maxW: 760 },
      { kind: 'text', text: 'tpl.thankSign', size: 64, preset: 'styleHand', style: { color: '#b45309', shadowBlur: 0, shadowY: 0 }, cx: 540, cy: 860 }
    ]
  }
]
