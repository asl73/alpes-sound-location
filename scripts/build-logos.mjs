// Régénère les logos vectoriels (texte vectorisé dans la police du site, Archivo).
// Usage : node scripts/build-logos.mjs
// Police : scripts/fonts/Archivo.ttf (Google Fonts, licence SIL Open Font License), utilisée seulement ici.
import opentype from 'opentype.js'
import fs from 'node:fs'

const buf = fs.readFileSync(new URL('./fonts/Archivo.ttf', import.meta.url))
const font = opentype.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength))

// Texte vectorisé avec les réglages des titres du site (graisse 760, largeur 72 %)
function text(str, { x, y, size, wght = 760, wdth = 72, track = 0, anchor = 'start' }) {
  const variation = { wght, wdth }
  const glyphs = [...str].map((ch) => font.charToGlyph(ch))
  const scale = size / font.unitsPerEm
  const shaped = glyphs.map((g) => (font.variation ? font.variation.getTransform(g, variation) : g))
  const adv = glyphs.map((g, i) => {
    let a = g.unicode === 32 ? size * 0.28 * (wdth / 100) : shaped[i].advanceWidth * scale
    if (i < glyphs.length - 1) a += font.getKerningValue(g, glyphs[i + 1]) * scale + track
    return a
  })
  const width = adv.reduce((s, a) => s + a, 0)
  let cx = anchor === 'middle' ? x - width / 2 : x
  let d = ''
  glyphs.forEach((g, i) => {
    if (g.unicode !== 32) d += shaped[i].getPath(cx, y, size).toPathData(2)
    cx += adv[i]
  })
  return { d, width }
}

// Met à l'échelle une polyligne "M x,y L x,y ..."
const fit = (d, s, dx = 0, dy = 0) =>
  d.replace(/(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/g, (_, a, b) => `${+(a * s + dx).toFixed(2)},${+(b * s + dy).toFixed(2)}`)

// ---------- Dessin de base (emblème rond, 240 x 240) ----------
const MOUNTAIN = 'M54,132 L88,68 L106,96 L130,48 L152,88 L168,68 L188,132 Z'
// Onde complète (5 pointes) pour les grands formats ; onde simplifiée (3 pointes, traits épais) pour les petites tailles
const WAVE_FULL = 'M60,114 L76,114 L86,92 L96,128 L106,76 L117,130 L127,96 L135,114 L180,114'
const WAVE_SMALL = 'M62,112 L90,112 L103,78 L118,130 L133,86 L144,112 L180,112'
const ASL = { x: 121, y: 198, size: 72, track: 1.5 }

// Emblème du site (en-tête, pied de page : 32 à 64 px)
const emblem = {
  viewBox: '0 0 240 240',
  circle: { cx: 120, cy: 120, r: 110, w: 8 },
  mountain: MOUNTAIN,
  mountainW: 7.5,
  wave: WAVE_SMALL,
  waveW: 7,
  text: text('ASL', { ...ASL, anchor: 'middle' }).d,
}

// Logo horizontal (272 x 78) : emblème, ASL, nom, métiers
const S = 0.325
const name = text('ALPES & SOUND LOCATION', { x: 93, y: 58, size: 16, track: 0.35 })
const sub = text('SONORISATION · ÉCLAIRAGE', { x: 93, y: 73, size: 8, wght: 660, wdth: 100, track: 2.65 })
const right = Math.ceil(93 + Math.max(name.width, sub.width) + 1)
const lockup = {
  viewBox: `0 0 ${right} 78`,
  circle: { cx: 120 * S, cy: 120 * S, r: 110 * S, w: 5 * S },
  mountain: fit(MOUNTAIN, S),
  mountainW: 5 * S,
  wave: fit(WAVE_FULL, S),
  waveW: 4.5 * S,
  emblemText: text('ASL', { x: ASL.x * S, y: ASL.y * S, size: ASL.size * S, track: ASL.track * S, anchor: 'middle' }).d,
  name: text('ASL', { x: 92, y: 37, size: 50, track: 1 }).d,
  sub1: name.d,
  sub2: sub.d,
}

// Logo vertical (240 x 206) : montagnes, ASL, nom
const vertical = {
  viewBox: '-8 -6 256 218',
  mountain: fit(MOUNTAIN, 1, -1, -42),
  wave: fit(WAVE_FULL, 1, -1, -42),
  asl: text('ASL', { x: 121, y: 172, size: 100, track: 2, anchor: 'middle' }).d,
  name: text('ALPES & SOUND LOCATION', { x: 120, y: 204, size: 21.6, track: 0.45, anchor: 'middle' }).d,
}

fs.writeFileSync(
  'src/components/logoPaths.ts',
  `// Généré par scripts/build-logos.mjs — ne pas modifier à la main.\nexport const EMBLEM = ${JSON.stringify(emblem, null, 2)} as const\n\nexport const LOCKUP = ${JSON.stringify(lockup, null, 2)} as const\n`,
)

// ---------- Fichiers SVG prêts à l'emploi (public/brand) ----------
const palettes = {
  couleur: { main: '#7A2540', wave: '#B98A34' },
  'fond-sombre': { main: '#F5EAE0', wave: '#C99A45' },
  blanc: { main: '#FFFFFF', wave: '#FFFFFF' },
  noir: { main: '#1A1A1A', wave: '#1A1A1A' },
}
const asl240 = text('ASL', { ...ASL, anchor: 'middle' }).d
const round = (c) => `<circle cx="120" cy="120" r="110" fill="none" stroke="${c.main}" stroke-width="5"/>
  <path d="${MOUNTAIN}" fill="none" stroke="${c.main}" stroke-width="5" stroke-linejoin="round"/>
  <path d="${WAVE_FULL}" fill="none" stroke="${c.wave}" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="${asl240}" fill="${c.main}"/>`
const svg = (vb, w, h, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" width="${w}" height="${h}">\n  ${body}\n</svg>\n`
for (const [key, c] of Object.entries(palettes)) {
  fs.writeFileSync(`public/brand/embleme-${key}.svg`, svg('0 0 240 240', 240, 240, round(c)))
  fs.writeFileSync(
    `public/brand/logo-horizontal-${key}.svg`,
    svg(lockup.viewBox, right * 4, 78 * 4, `<g transform="scale(${S})">${round(c)}</g>
  <path d="${lockup.name}" fill="${c.main}"/>
  <path d="${lockup.sub1}" fill="${c.main}"/>
  <path d="${lockup.sub2}" fill="${c.wave}"/>`),
  )
  fs.writeFileSync(
    `public/brand/logo-vertical-${key}.svg`,
    svg(vertical.viewBox, 512, 436, `<path d="${vertical.mountain}" fill="none" stroke="${c.main}" stroke-width="5" stroke-linejoin="round"/>
  <path d="${vertical.wave}" fill="none" stroke="${c.wave}" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="${vertical.asl}" fill="${c.main}"/>
  <path d="${vertical.name}" fill="${c.main}"/>`),
  )
}

// ---------- Favicon : montagnes et onde simplifiée sur disque bordeaux, lisible en 16 à 32 px ----------
const k = 64 / 240
const fav = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <circle cx="32" cy="32" r="31" fill="#7A2540"/>
  <path d="${fit(MOUNTAIN, k * 1.25, 32 - 121 * k * 1.25, 34 - 90 * k * 1.25)}" fill="none" stroke="#F5EAE0" stroke-width="3.2" stroke-linejoin="round"/>
  <path d="${fit(WAVE_SMALL, k * 1.25, 32 - 121 * k * 1.25, 34 - 90 * k * 1.25)}" fill="none" stroke="#D9AE5C" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>
</svg>
`
fs.writeFileSync('public/favicon.svg', fav)
console.log('Logos générés. Logo horizontal :', lockup.viewBox)
