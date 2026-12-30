// EcoGloss 500 ml flip-top bottle (UTR, CLR and the two PRO colours), modelled from the client's product photo.
// The Premium Car Shampoo bottle is a different shape: see premiumBottle.js.
// The outline, label position and colours are measurements taken from that photo. 1 unit = 100 photo px,
// the base sits at y = 0 and the front of the label faces +z.
import * as THREE from 'three'
import { mergeGeometries, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { LABEL, drawLabel } from './labelArt.js'
import { createPremiumBottle } from './premiumBottle.js'

export const BOTTLE_HEIGHT = 20.25
const BODY_R = 2.86
const CAP_R = 1.575
const SEAM = 19.55 // where the flip lid meets the cap
const SEGMENTS = 160
const NECK_R = 1.12
export const MOUTH_Y = 18.4 // height of the opening
export const PIVOT = 10 // bottles turn and lean about this height above their base

// What the spill (spill.js) needs to know about a bottle: its centre of mass, where the cap sits and the opening is,
// the rings it rolls on, how high the shampoo stands in the neck, and how far the cap must stay from it.
const FLIP_SPILL = {
  balance: 8.3, capMid: 18.4, mouthY: MOUTH_Y, liquidRest: 17.95, liquidLow: 16.2, reach: 14, gap: 4.5,
  rings: [[0, 2.41], [0.45, 2.86], [13.2, 2.86], [15.2, 2.54], [18.35, 1.15]],
  capRings: [[16.67, 1.575], [19.88, 1.575], [20.22, 1.2]],
}

// Shoulder: [height, radius] read off the silhouette
const SHOULDER = [
  [13.2, 2.86], [13.6, 2.855], [13.8, 2.845], [14.0, 2.83], [14.2, 2.81], [14.4, 2.78], [14.6, 2.74], [14.8, 2.687],
  [15.0, 2.62], [15.2, 2.54], [15.4, 2.445], [15.6, 2.33], [15.8, 2.195], [16.0, 2.035], [16.2, 1.84], [16.36, 1.655],
]

export const v2 = (x, y) => new THREE.Vector2(x, y)
export const arc = (cx, cy, r, from, to, n = 10) =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = from + ((to - from) * i) / n
    return v2(cx + Math.cos(a) * r, cy + Math.sin(a) * r)
  })

const shoulderCurve = new THREE.SplineCurve(SHOULDER.map(([y, r]) => v2(r, y)))

function bodyGeometry() {
  const pts = [
    v2(0, 0.22), v2(1.7, 0.2), v2(2.05, 0.1), ...arc(2.28, 0.1, 0.1, -Math.PI * 0.75, -Math.PI / 2, 4),
    ...arc(2.41, 0.45, 0.45, -Math.PI / 2, 0, 14),
    v2(BODY_R, 1.2), v2(BODY_R, 5), v2(BODY_R, 9), v2(BODY_R, 12.4),
    ...shoulderCurve.getSpacedPoints(48),
    // tight fillet up into the neck collar
    v2(1.59, 16.415), v2(1.562, 16.45), v2(1.552, 16.5), v2(1.55, 16.6), v2(1.54, 16.635), v2(1.5, 16.65), v2(1.2, 16.66), v2(1.14, 16.69), v2(NECK_R, 16.76),
    // neck, hidden until the cap comes off: outside wall, rounded lip, then down the inside
    v2(NECK_R, 17.4), ...arc(NECK_R - 0.07, MOUTH_Y - 0.07, 0.07, 0, Math.PI / 2, 5), ...arc(0.93, MOUTH_Y - 0.06, 0.06, Math.PI / 2, Math.PI, 5),
    v2(0.86, 17.6), v2(0.86, 16.2), v2(0.5, 15.9), v2(0, 15.9),
  ]
  const g = new THREE.LatheGeometry(pts, SEGMENTS)
  // Map the texture by real height, so the colour fade matches the photo
  const { position, uv } = g.attributes
  for (let i = 0; i < uv.count; i++) uv.setY(i, position.getY(i) / BOTTLE_HEIGHT)
  return g
}

// Screw thread on the neck
export function threadGeometry(neck = NECK_R, from = 17.02, turns = 2.25) {
  const pitch = 0.42
  class Helix extends THREE.Curve {
    getPoint(t, out = new THREE.Vector3()) {
      const a = t * turns * Math.PI * 2
      const r = neck - 0.05 + 0.07 * Math.min(1, t * 12, (1 - t) * 12)
      return out.set(Math.sin(a) * r, from + t * turns * pitch, Math.cos(a) * r)
    }
  }
  return new THREE.TubeGeometry(new Helix(), 220, 0.085, 8)
}

// The label is its own thin skin, so it stays sharp without a giant texture around the whole bottle.
function labelGeometry() {
  const cols = 48
  const rows = 24
  const g = new THREE.PlaneGeometry(1, 1, cols, rows)
  const { position, normal, uv } = g.attributes
  for (let i = 0; i < position.count; i++) {
    const a = (LABEL.left + uv.getX(i) * (LABEL.right - LABEL.left)) / 100 / BODY_R
    const y = 20.8 - (LABEL.bottom + uv.getY(i) * (LABEL.top - LABEL.bottom)) / 100
    const r = (y > 13.2 ? 2.86 - (y - 13.2) * 0.012 : BODY_R) + 0.006
    position.setXYZ(i, Math.sin(a) * r, y, Math.cos(a) * r)
    normal.setXYZ(i, Math.sin(a), 0, Math.cos(a))
  }
  return g
}

// Build a surface from a grid of [arc length, height, depth below the cap surface], wrapped on the cap.
function wrappedGrid(rows, { radial = false, flip = false } = {}) {
  const pos = []
  const nor = []
  const index = []
  const w = rows[0].length
  rows.forEach((row) => row.forEach(([s, y, d]) => {
    const a = s / CAP_R
    pos.push(Math.sin(a) * (CAP_R - d), y, Math.cos(a) * (CAP_R - d))
    nor.push(Math.sin(a), 0, Math.cos(a))
  }))
  for (let r = 0; r < rows.length - 1; r++) for (let c = 0; c < w - 1; c++) {
    const a = r * w + c
    if (flip) index.push(a, a + 1, a + w, a + 1, a + w + 1, a + w)
    else index.push(a, a + w, a + 1, a + 1, a + w, a + w + 1)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  g.setIndex(index)
  return radial ? g.toNonIndexed() : toCreasedNormals(g, 0.6)
}

export const plain = (g) => {
  const out = g.index ? g.toNonIndexed() : g
  out.deleteAttribute('uv')
  return out
}

function capGeometry() {
  const half = 0.59 // half width of the thumb recess
  const side = 0.8 // half width of the hand-built front patch
  const top = SEAM - 0.012
  const deep = 1.23 // height of the recess
  const gap = side / CAP_R
  const parts = []

  // Cap wall all the way round, leaving a window at the front for the recess
  const wall = [v2(1.3, 16.67), v2(1.545, 16.67), v2(1.568, 16.68), v2(CAP_R, 16.705), v2(CAP_R, 17.6), v2(CAP_R, 18.1), v2(CAP_R, top - 0.015)]
  const rim = [v2(CAP_R, top - 0.015), v2(CAP_R - 0.015, top), v2(1.2, top)]
  const lower = wall.slice(0, 6)
  parts.push(new THREE.LatheGeometry(lower, SEGMENTS))
  parts.push(new THREE.LatheGeometry(wall.slice(5), SEGMENTS, gap, Math.PI * 2 - gap * 2))
  parts.push(toCreasedNormals(new THREE.LatheGeometry(rim, SEGMENTS, gap, Math.PI * 2 - gap * 2), 0.5))

  // Thumb recess: straight sides running into a half-ellipse
  const N = 80 // lands a point exactly on each corner of the patch
  const straight = 0.5
  const ry = deep - straight
  const outline = Array.from({ length: N + 1 }, (_, i) => {
    const t = i / N
    if (t < 0.15) return [-half, -(t / 0.15) * straight]
    if (t > 0.85) return [half, -((1 - t) / 0.15) * straight]
    const a = Math.PI + ((t - 0.15) / 0.7) * Math.PI
    return [Math.cos(a) * half, -straight + Math.sin(a) * ry]
  })
  const border = outline.map(([, y], i) => {
    const t = i / N
    const bottom = 18.1 - top
    if (t < 0.15) return [-side, y]
    if (t > 0.85) return [side, y]
    const u = (t - 0.15) / 0.7
    if (u < 0.25) return [-side, -straight + (bottom + straight) * (u / 0.25)]
    if (u > 0.75) return [side, -straight + (bottom + straight) * ((1 - u) / 0.25)]
    return [-side + ((u - 0.25) / 0.5) * side * 2, bottom]
  })
  const mix = (k) => border.map(([bx, by], i) => [bx + (outline[i][0] - bx) * k, top + by + (outline[i][1] - by) * k, 0])
  parts.push(wrappedGrid([0, 0.25, 0.5, 0.75, 1].map(mix), { radial: true, flip: true }))

  // Scooped floor, deeper towards the lid so a thumb can catch it
  const floor = (k, d) => outline.map(([x, y]) => {
    const yy = y * k
    return [x * k, top + yy, d ?? 0.075 + 0.15 * (1 + yy / deep) ** 1.4]
  })
  parts.push(wrappedGrid([floor(1, 0), floor(0.988, 0.008), floor(0.978, 0.028), floor(0.972, 0.07), floor(0.95), ...[0.85, 0.7, 0.55, 0.4, 0.25, 0.1, 0.001].map((k) => floor(k))], { flip: true }))

  // Flip lid
  const lidBottom = SEAM + 0.012
  const tabTop = lidBottom + 0.16
  const tabGap = half / CAP_R
  parts.push(new THREE.LatheGeometry([
    v2(CAP_R, tabTop), v2(CAP_R, 19.86), ...arc(CAP_R - 0.26, 19.88, 0.26, 0, Math.PI * 0.47, 14),
    v2(1.0, 20.185), v2(0.6, 20.22), v2(0.25, 20.24), v2(0, 20.245),
  ], SEGMENTS))
  parts.push(new THREE.LatheGeometry([v2(CAP_R, lidBottom + 0.012), v2(CAP_R, tabTop)], SEGMENTS, tabGap, Math.PI * 2 - tabGap * 2))
  parts.push(toCreasedNormals(new THREE.LatheGeometry([v2(1.2, lidBottom), v2(CAP_R - 0.012, lidBottom), v2(CAP_R, lidBottom + 0.012)], SEGMENTS, tabGap, Math.PI * 2 - tabGap * 2), 0.5))
  // Inset lip of the lid above the recess
  const xs = [-half, -half + 0.012, ...Array.from({ length: 17 }, (_, i) => (-half + 0.012) + ((half - 0.012) * 2 * (i + 0.5)) / 17), half - 0.012, half]
  const lip = (y, d) => xs.map((x, i) => [x, y, i === 0 || i === xs.length - 1 ? 0 : d])
  parts.push(wrappedGrid([lip(tabTop, 0), lip(tabTop - 0.012, 0.035), lip(lidBottom + 0.02, 0.035), lip(lidBottom, 0.055), xs.map((x) => [x, lidBottom, 0.36])]))

  // Hollow inside that screws over the neck; it also stops light showing through the lid seam
  parts.push(new THREE.LatheGeometry([v2(0, 18.8), v2(1.3, 18.8), v2(1.3, 16.67)], 64))

  return mergeGeometries(parts.map(plain))
}

// Colour fade on the CLR bottle: [height from base in photo px, colour], sampled down its lit side
const CLR_FADE = [
  [50, '#DBAFD6'], [110, '#D9B2D7'], [170, '#D4B3D6'], [230, '#CDB7D4'], [290, '#C5BBD3'], [350, '#BCBFD2'], [410, '#B2C3D1'],
  [470, '#A7C5CF'], [530, '#9BC7CD'], [590, '#92CBCC'], [650, '#88CDCB'], [710, '#86CDCA'], [770, '#88CEC7'], [830, '#8DCDC3'],
  [890, '#9ACBC0'], [950, '#A7CBBC'], [1010, '#B2C7BA'], [1070, '#BCC8B8'], [1130, '#C3C5B9'], [1190, '#C6C3B9'], [1250, '#C7C4BC'],
  [1310, '#C8C4C1'], [1370, '#C8C3C6'], [1430, '#C7C3CD'], [1490, '#C5C3D1'], [1550, '#C3C2D4'], [1640, '#BBBBD7'],
]

function fadeTexture() {
  const c = document.createElement('canvas')
  c.width = 4
  c.height = 1024
  const ctx = c.getContext('2d')
  const g = ctx.createLinearGradient(0, 1024, 0, 0)
  CLR_FADE.forEach(([y, col]) => g.addColorStop(y / 100 / BOTTLE_HEIGHT, col))
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 4, 1024)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

// Finish of each flip-top bottle. capTurn: where the cap's thumb recess points, as screwed on in the photos.
const FINISH = {
  utr: { body: () => ({ name: 'Soft-touch black', color: '#0a0a0a', roughness: 0.46 }), cap: '#050505', capTurn: -1.08 },
  clr: { body: () => ({ name: 'Satin fade', map: fadeTexture(), roughness: 0.48 }), cap: '#050505', thread: '#BBBBD7' },
  pro: { body: () => ({ name: 'Matte white', color: '#efefec', roughness: 0.52 }), cap: '#6aa11c', capTurn: -1.08 },
  'pro-green': { body: () => ({ name: 'Matte pale green', color: '#d3e3b6', roughness: 0.52 }), cap: '#efefec' },
}

/**
 * id: 'utr' (matte black), 'clr' (pastel fade), 'pro' (white, green cap), 'pro-green' (pale green, white cap)
 * or 'premium' (the Premium Car Shampoo bottle). Returns a group; call userData.dispose() when done.
 */
export function createBottle(id, { anisotropy = 8 } = {}) {
  if (id === 'premium') return createPremiumBottle({ anisotropy })
  const finish = FINISH[id]
  const group = new THREE.Group()
  group.name = `EcoGloss-${id.toUpperCase()}`

  const body = new THREE.Mesh(bodyGeometry(), new THREE.MeshPhysicalMaterial(finish.body()))
  body.name = 'Body'

  const art = new THREE.Texture(drawLabel(id))
  art.needsUpdate = true
  art.colorSpace = THREE.SRGBColorSpace
  art.generateMipmaps = true
  art.minFilter = THREE.LinearMipmapLinearFilter
  art.anisotropy = anisotropy
  const label = new THREE.Mesh(labelGeometry(), new THREE.MeshPhysicalMaterial({
    name: 'Label print', map: art, transparent: true, roughness: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2,
  }))
  label.name = 'Label'
  label.renderOrder = 1

  const cap = new THREE.Mesh(capGeometry(), new THREE.MeshPhysicalMaterial({ name: 'Gloss cap', color: finish.cap, roughness: 0.14, side: THREE.DoubleSide }))
  cap.name = 'Flip-top cap'
  cap.rotation.y = finish.capTurn || 0

  const thread = new THREE.Mesh(threadGeometry(), finish.thread ? new THREE.MeshPhysicalMaterial({ name: 'Thread', color: finish.thread, roughness: 0.48 }) : body.material)
  thread.name = 'Neck thread'

  // Shampoo sitting in the neck, seen once the cap is off
  const liquid = new THREE.Mesh(new THREE.CircleGeometry(0.87, 40), new THREE.MeshPhysicalMaterial({ name: 'Shampoo', color: '#1f8f3a', roughness: 0.08 }))
  liquid.rotation.x = -Math.PI / 2
  liquid.position.y = 17.95
  liquid.name = 'Shampoo'

  group.add(body, thread, liquid, label, cap)
  Object.assign(group.userData, { cap, liquid, spill: FLIP_SPILL })
  group.userData.dispose = () => disposeAll(group)
  return group
}

export const disposeAll = (group) => group.traverse((o) => {
  o.geometry?.dispose()
  o.material?.map?.dispose()
  o.material?.dispose()
})
