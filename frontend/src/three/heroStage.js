// The animated hero scene, a carousel of products. Each product's bottles rise in, spin, orbit each other,
// follow the pointer, can be turned by dragging, and spill when their cap is clicked (see spill.js); then they
// sink away as the next product arrives. When the page is scrolled to the product cards, the bottles on show
// drop on to their own product's card (see landing.js).
import * as THREE from 'three'
import { createBottle } from './bottle.js'
import { createLanding } from './landing.js'
import { createSpill } from './spill.js'
import { addLights, createStudio } from './studio.js'

// The products in the carousel, in order, and their bottles: the one in front first.
// The key names the product card they land on: data-bottle-landing="<key>".
export const GROUPS = [['utr', 'clr'], ['pro', 'pro-green'], ['premium']]
export const GROUP_KEYS = ['utr-clr', 'pro', 'premium']
const TILT = { utr: 0.13, clr: -0.05, pro: 0.13, 'pro-green': -0.05, premium: 0.05 } // same lean as in the product photos
const SWIRL = 2.4 // how far round a product comes as it arrives
const FOV = 24
const FLOOR = -1.5
const DROP_TIME = 1.1 // seconds from the hero to the card
const damp = THREE.MathUtils.damp

function createShadow() {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const ctx = c.getContext('2d')
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  g.addColorStop(0, 'rgba(20,24,20,.55)')
  g.addColorStop(0.45, 'rgba(20,24,20,.2)')
  g.addColorStop(1, 'rgba(20,24,20,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 128)
  const m = new THREE.Mesh(new THREE.PlaneGeometry(13, 13), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }))
  m.rotation.x = -Math.PI / 2
  return m
}

/**
 * canvas: covers the whole window and is kept in view while scrolling, so the bottles can leave the hero.
 * surface: the hero area the bottles live in; it frames the scene and takes the pointer.
 */
export function createHeroStage(canvas, surface, { active = 0, still = false, onSelect, onPhase, onAway } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' })
  renderer.toneMapping = THREE.NeutralToneMapping
  const scene = new THREE.Scene()
  const studio = createStudio(renderer)
  scene.environment = studio.texture
  addLights(scene)
  const camera = new THREE.PerspectiveCamera(FOV, 1, 10, 200)

  const stage = new THREE.Group()
  scene.add(stage)
  const anisotropy = renderer.capabilities.getMaxAnisotropy()
  const actors = GROUPS.flatMap((ids, group) => ids.map((id, slot) => {
    const bottle = createBottle(id, { anisotropy })
    const spinner = new THREE.Group() // turns around the bottle's own axis
    const leaner = new THREE.Group() // leans and floats, pivoting near the middle of the bottle
    bottle.position.y = -10
    spinner.add(bottle)
    leaner.add(spinner)
    const shadow = createShadow()
    stage.add(leaner, shadow)
    // Easy-to-hit invisible target around the cap
    const target = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.1, 4.6, 16), new THREE.MeshBasicMaterial())
    target.position.y = 18.5
    target.visible = false
    bottle.add(target)
    return { id, group, slot, bottle, spinner, leaner, shadow, target, capHome: bottle.userData.cap.rotation.y, hover: 0, clock: -2.6, drag: 0, velocity: 0, settle: 0, turnTo: null }
  }))
  // Each product: where its bottles are round their orbit, which one is in front, and how far risen into view
  const groups = GROUPS.map((ids, i) => ({ actors: actors.filter((o) => o.group === i), orbit: 0, orbitTarget: 0, front: 0, rise: 0 }))
  // Every bottle's materials are ready before the first product changes, so none stutters on its first appearance
  renderer.compile(scene, camera)
  const capShadow = createShadow()
  capShadow.material.opacity = 0
  stage.add(capShadow)
  const spill = createSpill({ renderer, scene, stage, floor: FLOOR, capShadow, shadows: [...actors.map((o) => o.shadow), capShadow], onPhase })

  let current = active
  groups[current].orbit = still ? 0 : -SWIRL
  groups[current].rise = still ? 1 : 0
  let wide = true
  let viewW = 40
  let dragging = null
  let visible = true
  let disposed = false
  let hovered = null
  let pressed = null
  let queued = null // bottle to open once it has moved to the front
  const home = { midY: 10, dist: 60, unit: 0.04 }
  const landing = createLanding({ canvas, camera })
  let drop = 0 // 0 in the hero, 1 down on the card; runs on time, not on scroll position
  let pace = 0
  let down = null // whether they belong on the card; null without a card
  let away = false
  let top = 0 // where the canvas starts, from the top of the window
  const box = { w: 1, h: 1, stageH: 1, top: 0 }
  const pointer = { x: 0, y: 0, sx: 0, sy: 0 }

  const frontOf = (g) => g.actors.find((o) => o.slot === g.front)

  function pose(t, dt) {
    pointer.sx = damp(pointer.sx, pointer.x, 3, dt)
    pointer.sy = damp(pointer.sy, pointer.y, 3, dt)
    const idle = 1 - THREE.MathUtils.smoothstep(drop, 0, 0.12) // the hero's own motion fades out as they set off

    // Ellipse the bottles travel round: front-left is the featured spot, back-right the resting spot
    const a = wide ? 4.6 : 3.1
    const b = 6.5
    const px = wide ? viewW * 0.085 + a : a - 1.1
    groups.forEach((g, gi) => {
      // The product on show rises into view; the others sink away. Once the bottles head for the card, only theirs.
      const chosen = gi === current // (it can't change while the bottles are away on the card)
      // The next product waits until the one before has all but gone, so the two never share the stage
      const clear = still || drop > 0 || groups.every((h, j) => j === gi || h.rise < 0.15)
      const want = chosen && clear ? 1 : 0
      if (!want && g.rise > 0) g.leaving = true
      else if (g.rise === 0) g.leaving = false // (called back half-way out, it rises from where it got to)
      g.orbit = still ? g.orbitTarget : damp(g.orbit, g.orbitTarget, 3, dt)
      // (and out of the way quickly once the bottles set off for the card)
      // Leaving is quick: gone in about a third of a second
      g.rise = still ? want : damp(g.rise, want, want ? 3.2 : 11, dt)
      if (!want && (g.rise < 0.01 || drop === 1)) g.rise = 0
    })
    actors.forEach((o) => {
      const g = groups[o.group]
      const shown = g.rise > 0
      o.leaner.visible = o.shadow.visible = shown
      if (!shown) return
      const { rise, orbit, orbitTarget } = g
      const i = o.slot
      const angle = orbit + i * Math.PI
      const front = (Math.cos(angle) + 1) / 2
      // A product with one bottle stands between the two spots a pair would take
      const solo = g.actors.length === 1
      const x = px - Math.cos(angle) * a - Math.sin(angle) * a * 0.9 + (solo ? a * 0.55 : 0)
      const z = Math.cos(angle) * b - Math.sin(angle) * b - b - (solo ? 1.5 : 0)
      const opening = spill.actor === o
      const loose = opening ? 1 - spill.calm : 1 // it steadies itself while being opened
      const bob = still ? 0 : Math.sin(t * 0.9 + i * 2.1 + o.group) * 0.28 * loose
      // Rising in, it comes up from just below; leaving, it drops well clear of the banner
      o.leaner.position.set(x, 10 + bob - (1 - rise) * (g.leaving ? 40 : 24), z)
      o.leaner.rotation.set(pointer.sy * 0.07 * loose, 0, THREE.MathUtils.lerp(0.11, TILT[o.id] - pointer.sx * 0.04 * front, loose))

      // Continuous turn that lingers while the label faces the front
      if (opening) { /* spill.js turns this one */ } else if (!still) {
        if (dragging !== o) {
          o.clock += dt * idle * (0.62 + 2.2 * Math.abs(orbitTarget - orbit) * 0.5)
          o.drag += o.velocity * dt
          o.velocity = damp(o.velocity, 0, 2.5, dt)
          o.settle = damp(o.settle, 0, 1.8, dt)
        }
        o.spinner.rotation.y = o.clock - 0.8 * Math.sin(o.clock) + o.drag + o.settle + pointer.sx * 0.25 * front
      } else o.spinner.rotation.y = o.drag

      // The cap gives a little when pointed at
      if (!opening) {
        o.hover = damp(o.hover, hovered === o ? 1 : 0, 9, dt)
        o.bottle.userData.cap.rotation.y = o.capHome + o.hover * 0.45
        o.bottle.userData.cap.position.y = o.hover * 0.09
      }

      o.shadow.position.set(x, FLOOR, z)
      o.shadow.rotation.z = 0
      o.shadow.scale.set(1, 1, 1)
      o.shadow.material.opacity = rise * (0.85 - bob * 0.5) * idle
      fly(o, i)
    })

    const q = queued && groups[queued.group]
    if (queued && q.rise > 0.95 && Math.abs(q.orbitTarget - q.orbit) < 0.1 && spill.phase === 'idle') {
      spill.open(queued, !wide)
      queued = null
    }
    spill.update(dt)
  }

  // Scroll offset still applied to the scene: the hero scrolls with the page, the card is seen straight on
  const slide = () => (still ? 0 : window.scrollY * (1 - THREE.MathUtils.smoothstep(drop, 0, 0.8)))

  function fly(o, i) {
    const t = down === null || spill.actor === o || o.group !== current ? 0 : landing.progress(drop, i)
    o.leaner.scale.setScalar(1)
    if (t <= 0) { o.turnTo = null; return }
    const now = o.spinner.rotation.y
    o.turnTo ??= Math.PI * 2 * Math.round(now / (Math.PI * 2)) // the shortest way round to the label
    const drift = landing.place(o.leaner, o.id, t, { rise: slide() - window.scrollY - top, top, depth: home.dist, unit: home.unit })
    o.spinner.rotation.y = THREE.MathUtils.lerp(now, o.turnTo, drift)
  }

  function track(dt) {
    if (still) return
    const r = surface.getBoundingClientRect()
    const spilled = spill.phase !== 'idle'
    if (spilled && window.scrollY > 120) spill.reset() // tidy up before dropping
    const step = Math.min(dt, 1 / 30) // a slow frame must not make them jump
    // The bottles on show land on their own product's card; which card is settled while they're still in the hero
    if (drop === 0) landing.aim(GROUP_KEYS[current])
    down = landing.check()
    pace = damp(pace, down && !spilled ? 1 : -1, 14, step)
    drop = THREE.MathUtils.clamp(drop + (pace * step) / DROP_TIME, 0, 1)
    if (drop === 0 || drop === 1) pace = 0
    if (down !== null) landing.clear()
    // The canvas follows the window while things move. Once the bottles are down it is parked over the card,
    // where it scrolls with the page by itself: nothing to redraw and nothing to fall out of step.
    top = down && drop === 1 ? landing.rest() : 0
    canvas.style.transform = `translateY(${top - r.top}px)`
    // On top of the page and its cards once they leave the hero; behind the hero text before that
    canvas.style.zIndex = drop > 0 ? 30 : ''
    // Inside the hero, bottles arriving from below and leaving downwards stay within it
    canvas.style.maskImage = drop === 0 ? `linear-gradient(#000 ${r.bottom - (wide ? 1 : 50)}px, transparent ${r.bottom}px)` : ''
    if (away !== drop > 0) { away = !away; onAway?.(away) }
  }

  // Look down at the floor a little more while something is being spilled on it
  function aim() {
    const k = spill.view
    camera.position.set(0, home.midY + 3.5 + k * (wide ? 11 : 15), home.dist * (1 + k * (wide ? 0.04 : 0.22)))
    camera.lookAt(0, home.midY - k * (wide ? 2.6 : 3.2), 0)
    camera.updateMatrixWorld()
    // Frame the hero area, extended to the rest of the window
    camera.setViewOffset(box.w, box.stageH, 0, -box.top + slide(), box.w, box.h)
  }

  let time = 0
  let last = 0
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000 || 0)
    last = now
    time += dt
    track(dt)
    aim()
    pose(time, dt)
    spill.prepare(camera)
    renderer.render(scene, camera)
    if (resting()) { looping = false; renderer.setAnimationLoop(null) }
  }
  // Nothing to draw once the bottles are lying on the card, or while the hero is out of sight
  const resting = () => !still && (down ? drop === 1 && groups.every((g, i) => i === current || g.rise === 0) : !visible && drop === 0)
  const draw = () => { if (!disposed) { aim(); pose(time, 0); renderer.render(scene, camera) } }
  let looping = false
  let moved = false // the layout changed, so a parked canvas needs placing again
  const run = () => {
    if (still) return draw()
    if (looping || (down && drop === 1 && landing.check() && !moved)) return
    moved = false
    looping = true
    last = performance.now()
    renderer.setAnimationLoop(frame)
  }

  function resize() {
    const w = canvas.clientWidth
    const h = canvas.clientHeight
    if (!w || !h) return
    const area = surface.getBoundingClientRect()
    Object.assign(box, { w, h, stageH: area.height, top: area.top + window.scrollY })
    if (still) canvas.style.transform = `translateY(${-box.top}px)`
    wide = w >= 1024
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.setSize(w, h, false)
    const viewH = wide ? 27.5 : Math.max(26, 19 / (w / box.stageH))
    viewW = viewH * (w / box.stageH)
    home.unit = viewH / box.stageH
    home.dist = viewH / 2 / Math.tan(THREE.MathUtils.degToRad(FOV / 2))
    home.midY = wide ? 10.7 : 9.6
    moved = true
    draw()
  }

  const ray = new THREE.Raycaster()
  const at = new THREE.Vector2()
  function capUnder(e) {
    if (still || spill.phase !== 'idle' || drop > 0 || e.target !== surface) return null
    const r = canvas.getBoundingClientRect()
    ray.setFromCamera(at.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), camera)
    const hit = ray.intersectObjects(groups[current].actors.map((o) => o.target), false)[0]
    return hit ? actors.find((o) => o.target === hit.object) : null
  }
  function openBottle(o) {
    if (still || spill.phase !== 'idle') return
    hovered = null
    surface.style.cursor = ''
    queued = o
    // Bring a bottle at the back round to the front before opening it
    const g = groups[o.group]
    if (o.slot !== g.front) { g.front = o.slot; g.orbitTarget += Math.PI; turnIn(o) }
  }

  // Arrive turning into the label rather than away from it, easing over from wherever it was facing
  function turnIn(o) {
    const angle = (c) => c - 0.8 * Math.sin(c)
    const was = angle(o.clock) + o.drag + o.settle - angle(-3.4)
    o.settle = was - Math.PI * 2 * Math.round(was / (Math.PI * 2))
    o.clock = -3.4
    o.drag = 0
    o.velocity = 0
  }

  function activate(i) {
    if (i === current || !groups[i]) return
    spill.reset()
    queued = null
    groups[current].orbitTarget += 1.3 // the product leaving carries on round as it sinks away
    current = i
    const g = groups[i]
    // Its front bottle ends up in front again, a little further on round the orbit than where it last stopped
    const base = -g.front * Math.PI
    g.orbitTarget = base + Math.PI * 2 * Math.ceil((g.orbitTarget - base) / (Math.PI * 2) - 1e-6)
    if (g.rise === 0) g.orbit = g.orbitTarget - SWIRL // and it swirls in from below
    g.actors.forEach(turnIn)
    if (still) draw()
  }

  const onMove = (e) => {
    const r = canvas.getBoundingClientRect()
    pointer.x = ((e.clientX - r.left) / r.width) * 2 - 1
    pointer.y = ((e.clientY - r.top) / r.height) * 2 - 1
    if (!dragging) {
      hovered = e.pointerType === 'touch' ? null : capUnder(e)
      surface.style.cursor = hovered ? 'pointer' : ''
      return
    }
    if (pressed && Math.hypot(e.clientX - pressed.x, e.clientY - pressed.y) > 8) pressed = null
    const dx = e.clientX - dragging.lastX
    const now = performance.now()
    dragging.drag += dx * 0.011
    dragging.velocity = THREE.MathUtils.clamp((dx * 0.011) / Math.max(0.008, (now - dragging.lastT) / 1000), -9, 9)
    dragging.lastX = e.clientX
    dragging.lastT = now
    if (still) draw()
  }
  const onDown = (e) => {
    if (spill.phase !== 'idle') return
    const o = capUnder(e)
    pressed = o && { o, x: e.clientX, y: e.clientY }
    dragging = frontOf(groups[current])
    dragging.lastX = e.clientX
    dragging.lastT = performance.now()
    dragging.velocity = 0
    surface.setPointerCapture?.(e.pointerId)
  }
  const onUp = (e) => {
    dragging = null
    if (pressed && e.type === 'pointerup') openBottle(pressed.o)
    pressed = null
  }

  const ro = new ResizeObserver(() => { resize(); if (!still) run() })
  ro.observe(canvas)
  ro.observe(surface)
  const layout = new ResizeObserver(() => { moved = true; if (!still) run() })
  layout.observe(document.body)
  if (!still) window.addEventListener('scroll', run, { passive: true })
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (!visible) spill.cancel(); run() })
  io.observe(surface)
  if (!still) window.addEventListener('pointermove', onMove, { passive: true })
  else surface.addEventListener('pointermove', onMove, { passive: true })
  surface.addEventListener('pointerdown', onDown)
  window.addEventListener('pointerup', onUp)
  window.addEventListener('pointercancel', onUp)
  resize()
  landing.aim(GROUP_KEYS[current])
  if (!still) drop = landing.check() ? 1 : 0 // the page may open part-way down
  if (!still) spill.warm(camera)
  run()

  return {
    /** Stand the bottle back up and clear the floor */
    reset() { spill.reset() },
    /** Show product i (an index into GROUPS) */
    setActive(i) {
      if (drop > 0) return // the bottles are on their way to their card, or lying on it
      activate(i)
    },
    dispose() {
      disposed = true
      renderer.setAnimationLoop(null)
      ro.disconnect()
      layout.disconnect()
      io.disconnect()
      window.removeEventListener('scroll', run)
      landing.release()
      window.removeEventListener('pointermove', onMove)
      surface.removeEventListener('pointermove', onMove)
      surface.removeEventListener('pointerdown', onDown)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
      spill.dispose()
      capShadow.geometry.dispose()
      capShadow.material.map.dispose()
      capShadow.material.dispose()
      actors.forEach((o) => {
        o.bottle.userData.dispose()
        o.shadow.geometry.dispose()
        o.shadow.material.map.dispose()
        o.shadow.material.dispose()
      })
      studio.dispose()
      renderer.dispose()
    },
  }
}
