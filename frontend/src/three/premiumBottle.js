// EcoGloss Premium Car Shampoo, 500 ml: a clear bottle full of green shampoo, a black wrap-around label and a
// black disc-top cap. Measured from the client's product photo (1080 x 1448): the bottle stands 1087 px tall
// there, scaled to the same height as the flip-top bottles so they share the stage, spill and physics.
// The base sits at y = 0 and the front of the label faces +z.
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { LOGO_BOX, LOGO_ECO, LOGO_GLOSS } from './labelArt.js'
import { arc, disposeAll, plain, threadGeometry, v2 } from './bottle.js'

const K = 20.25 / 1087 // units per photo px
const BASE = 1285 // photo y of the base
const h = (y) => (BASE - y) * K
const R = 171.5 * K // body radius
const NECK = 1.18
const MOUTH = 17.5 // the neck runs on up inside the cap
const LABEL_TOP = 548 // photo y of the label's edges
const LABEL_BOTTOM = 1197
const AROUND = 2 * Math.PI * 171.5 // label length round the bottle, in photo px

const SPILL = {
  balance: 7.4, capMid: 18.5, tip: 1.6, mouthY: MOUTH, liquidRest: 17.2, liquidLow: 15.7, reach: 15.2, gap: 4.7,
  rings: [[0, 2.75], [0.45, R], [15.15, R], [15.65, 2.6], [17.45, 1.2]],
  capRings: [[16.8, 1.56], [19.75, 1.46], [20.2, 1.05]],
}

function bodyGeometry() {
  const pts = [
    v2(0, 0.16), v2(2.4, 0.12), ...arc(R - 0.48, 0.5, 0.48, -Math.PI / 2, 0, 12),
    v2(R, 1), v2(R, 8), v2(R, 15.1),
    // a rounded shoulder, almost flat on top, into the neck
    ...arc(R - 0.55, 15.1, 0.55, 0, Math.PI / 2, 16), v2(1.9, 15.67), v2(1.45, 15.74), ...arc(NECK + 0.12, 15.86, 0.12, -Math.PI / 2, -Math.PI, 5),
    // neck, then the rounded lip and down inside
    v2(NECK, MOUTH - 0.15), ...arc(NECK - 0.07, MOUTH - 0.07, 0.07, 0, Math.PI / 2, 5), ...arc(1.03, MOUTH - 0.06, 0.06, Math.PI / 2, Math.PI, 5),
    v2(0.97, 16.2), v2(0.97, 15.5), v2(0, 15.4),
  ]
  const g = new THREE.LatheGeometry(pts, 160)
  const { position, uv } = g.attributes
  for (let i = 0; i < uv.count; i++) uv.setY(i, position.getY(i) / 20.25) // the colour runs by height
  return g
}

// Green shampoo seen through the clear plastic: darker low down, lighter where it meets the air near the top
function liquidTexture() {
  const c = document.createElement('canvas')
  c.width = 4
  c.height = 1024
  const ctx = c.getContext('2d')
  const g = ctx.createLinearGradient(0, 1024, 0, 0)
  ;[[0, '#062a13'], [0.6, '#0a3a1d'], [1.6, '#0b3f21'], [13.4, '#02430f'], [13.9, '#00561a'], [14.3, '#2c723c'], [14.7, '#5d9a66'],
    [15.2, '#79a87f'], [15.65, '#869d8c'], [15.9, '#a3b5ac'], [16.8, '#b3c2bb']].forEach(([y, col]) => g.addColorStop(y / 20.25, col))
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 4, 1024)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

function capGeometry() {
  const parts = [
    new THREE.LatheGeometry([
      v2(1.3, 16.8), v2(1.53, 16.8), v2(1.565, 16.85), v2(1.565, 17.1), v2(1.48, 17.16), v2(1.46, 17.3), v2(1.46, 19.7),
      ...arc(1.2, 19.72, 0.26, 0, Math.PI / 2, 10), v2(0.9, 19.99), v2(0, 20.0),
    ], 128),
    // Hollow inside that screws over the neck
    new THREE.LatheGeometry([v2(0, 18.9), v2(1.3, 18.9), v2(1.3, 16.8)], 48),
  ]
  // The disc you press to open it, tipped up a little at the front, as in the photo
  const disc = new THREE.CylinderGeometry(0.92, 0.95, 0.16, 64)
  disc.rotateX(-0.12)
  disc.translate(0, 20.1, 0.04)
  parts.push(disc)
  return mergeGeometries(parts.map(plain))
}

/* ---------- label ---------- */

// Photo position across the front of the bottle → distance round the label from its centre
const around = (x) => 171.5 * Math.asin(THREE.MathUtils.clamp((x - 551.5) / 171.5, -1, 1))

function sparkles(c) {
  const star = (x, y, r) => {
    c.beginPath()
    c.moveTo(x, y - r); c.quadraticCurveTo(x, y, x + r, y); c.quadraticCurveTo(x, y, x, y + r); c.quadraticCurveTo(x, y, x - r, y); c.quadraticCurveTo(x, y, x, y - r)
    c.stroke()
  }
  star(14, 0, 16); star(-14, -12, 8); star(-6, 14, 9)
}
function bubbles(c) {
  ;[[-14, 10, 11], [4, 12, 12], [-4, -2, 9], [14, -8, 6], [20, 4, 4], [-20, -12, 4], [4, -18, 4]].forEach(([x, y, r]) => { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.stroke() })
}
function shield(c) {
  c.beginPath()
  c.moveTo(0, -26); c.lineTo(22, -18); c.lineTo(22, 0); c.quadraticCurveTo(20, 18, 0, 28); c.quadraticCurveTo(-20, 18, -22, 0); c.lineTo(-22, -18); c.closePath()
  c.stroke()
  c.save(); c.scale(0.45, 0.45); sparkles(c); c.restore()
}

function drawLabel(scale = 2) {
  const W = Math.round(AROUND)
  const H = LABEL_BOTTOM - LABEL_TOP
  const canvas = document.createElement('canvas')
  canvas.width = W * scale
  canvas.height = H * scale
  const c = canvas.getContext('2d')
  c.scale(scale, scale)
  c.fillStyle = '#0b0c0e'
  c.fillRect(0, 0, W, H)
  // From here on: x = photo px round the bottle from the front (0), y = photo y
  c.translate(W / 2, -LABEL_TOP)
  const font = (size, weight = 700) => `${weight} ${size}px "Inter Variable", Inter, "Segoe UI", Arial, sans-serif`

  // A faint sheen line where the sleeve was printed, and the thin green rule
  c.fillStyle = 'rgba(255,255,255,.035)'
  c.fillRect(-60, LABEL_TOP, 40, H)
  c.fillStyle = '#7ED348'
  c.fillRect(around(536), 952, 2, 190)

  // ECO GLOSS, reading upwards: the logo paths, set upright (they're drawn in italics) and stood on end
  c.save()
  c.translate(around(441), 1062)
  c.rotate(-Math.PI / 2)
  c.scale(397 / 256, 72 / 65)
  c.transform(1, 0, 0.0956, 1, -5.5, 0)
  c.fillStyle = '#7ED348'
  c.fill(new Path2D(LOGO_BOX))
  c.fillStyle = '#0b0c0e'
  c.fill(new Path2D(LOGO_ECO))
  c.fillStyle = '#FFFFFF'
  c.fill(new Path2D(LOGO_GLOSS))
  c.restore()

  // PREMIUM CAR SHAMPOO beside it
  c.save()
  c.translate(around(530), 900)
  c.rotate(-Math.PI / 2)
  c.fillStyle = '#E9ECE8'
  c.font = font(12.5, 600)
  c.letterSpacing = '4px'
  c.fillText('PREMIUM CAR SHAMPOO', 0, 0)
  c.restore()

  // Three claims, each an icon over two lines
  c.lineWidth = 2
  c.strokeStyle = '#7ED348'
  c.lineJoin = 'round'
  c.textAlign = 'center'
  ;[[sparkles, 795, ['LONG', 'LASTING SHINE']], [bubbles, 912, ['RICH', 'FOAMING ACTION']], [shield, 1050, ['PROTECTS', 'PAINT& COATING']]].forEach(([icon, y, lines]) => {
    const x = around(620)
    c.save(); c.translate(x, y); icon(c); c.restore()
    c.fillStyle = '#FFFFFF'
    c.font = `italic ${font(10, 800)}`
    lines.forEach((t, i) => c.fillText(t, x, y + 44 + i * 12))
  })

  // Volume and formula
  c.textAlign = 'center'
  c.fillStyle = '#F2F2F2'
  c.font = font(15, 800)
  c.fillText('500ML', around(486), 1168)
  c.fillStyle = '#7ED348'
  c.font = font(7.5, 600)
  c.fillText('pH Balanced Formula', around(488), 1183)

  // Small print round the sides and back
  c.textAlign = 'left'
  c.fillStyle = 'rgba(235,235,235,.55)'
  const small = [
    ['DIRECTIONS', 'Rinse the vehicle to remove loose dirt.', 'Add 30 ml to 10 L of water and mix.', 'Wash from the top down with a', 'microfibre mitt. Rinse and dry.'],
    ['CAUTION', 'Keep out of reach of children.', 'Avoid contact with eyes. If contact', 'occurs, rinse with plenty of water.', 'Do not swallow.'],
    ['STORAGE', 'Store in a cool, dry place away', 'from direct sunlight.'],
  ]
  let y = 760
  small.forEach(([title, ...lines]) => {
    c.font = font(8.5, 800)
    c.fillText(title, 200, y)
    c.font = font(7.5, 500)
    lines.forEach((t, i) => c.fillText(t, 200, y + 13 + i * 11))
    y += 26 + lines.length * 11
  })
  y = 800
  ;['EcoGloss Premium Car Shampoo', 'pH-balanced · plant-based surfactants', 'Biodegradable formula', 'Safe on paint, wax and ceramic coatings'].forEach((t) => { c.font = font(7.5, 500); c.fillText(t, -330, y); y += 11 })
  return canvas
}

function labelGeometry() {
  const top = h(LABEL_TOP)
  const bottom = h(LABEL_BOTTOM)
  // Open sleeve, starting at the back so the middle of the artwork lands on the front
  const g = new THREE.CylinderGeometry(R + 0.008, R + 0.008, top - bottom, 160, 1, true, -Math.PI, Math.PI * 2)
  g.translate(0, (top + bottom) / 2, 0)
  return g
}

export function createPremiumBottle({ anisotropy = 8 } = {}) {
  const group = new THREE.Group()
  group.name = 'EcoGloss-PREMIUM'

  const bodyMaterial = new THREE.MeshPhysicalMaterial({ name: 'Clear bottle, green shampoo', map: liquidTexture(), roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.06 })
  const body = new THREE.Mesh(bodyGeometry(), bodyMaterial)
  body.name = 'Body'

  const art = new THREE.CanvasTexture(drawLabel())
  art.colorSpace = THREE.SRGBColorSpace
  art.anisotropy = anisotropy
  const label = new THREE.Mesh(labelGeometry(), new THREE.MeshPhysicalMaterial({ name: 'Wrap label', map: art, roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.2 }))
  label.name = 'Label'

  const cap = new THREE.Mesh(capGeometry(), new THREE.MeshPhysicalMaterial({ name: 'Gloss black cap', color: '#060606', roughness: 0.16, side: THREE.DoubleSide }))
  cap.name = 'Disc-top cap'

  const thread = new THREE.Mesh(threadGeometry(NECK, 16.9, 1.25), new THREE.MeshPhysicalMaterial({ name: 'Neck', color: '#b3c2bb', roughness: 0.15 }))
  thread.name = 'Neck thread'

  const liquid = new THREE.Mesh(new THREE.CircleGeometry(0.95, 40), new THREE.MeshPhysicalMaterial({ name: 'Shampoo', color: '#1f8f3a', roughness: 0.08 }))
  liquid.rotation.x = -Math.PI / 2
  liquid.position.y = SPILL.liquidRest
  liquid.name = 'Shampoo'

  group.add(body, thread, liquid, label, cap)
  Object.assign(group.userData, { cap, liquid, spill: SPILL })
  group.userData.dispose = () => disposeAll(group)
  return group
}
