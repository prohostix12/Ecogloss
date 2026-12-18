// The animated hero scene: two bottles that spin, orbit each other when the product changes,
// follow the pointer, can be turned by dragging, and spill when their cap is clicked (see spill.js).
// When the product card below scrolls into view they drop on to it (see landing.js).
import * as THREE from 'three'
import { createBottle } from './bottle.js'
import { createLanding } from './landing.js'
import { createSpill } from './spill.js'
import { addLights, createStudio } from './studio.js'

const IDS = ['utr', 'clr']
const TILT = { utr: 0.13, clr: -0.05 } // same lean as in the product photo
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
export function createHeroStage(canvas, surface, { active = 'utr', still = false, onSelect, onPhase, onAway } = {}) {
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
  const actors = IDS.map((id) => {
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
    return { id, bottle, spinner, leaner, shadow, target, capHome: bottle.userData.cap.rotation.y, hover: 0, clock: -2.6, drag: 0, velocity: 0, settle: 0, turnTo: null }
  })
  const capShadow = createShadow()
  capShadow.material.opacity = 0
  stage.add(capShadow)
  const spill = createSpill({ renderer, scene, stage, floor: FLOOR, capShadow, shadows: [...actors.map((o) => o.shadow), capShadow], onPhase })

  let current = active
  let orbitTarget = active === 'utr' ? 0 : Math.PI
  let orbit = still ? orbitTarget : orbitTarget - 2.4
  let rise = still ? 1 : 0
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

  function pose(t, dt) {
    orbit = still ? orbitTarget : damp(orbit, orbitTarget, 2.6, dt)
    rise = still ? 1 : damp(rise, 1, 2.2, dt)
    pointer.sx = damp(pointer.sx, pointer.x, 3, dt)
    pointer.sy = damp(pointer.sy, pointer.y, 3, dt)
    const idle = 1 - THREE.MathUtils.smoothstep(drop, 0, 0.12) // the hero's own motion fades out as they set off

    // Ellipse the bottles travel round: front-left is the featured spot, back-right the resting spot
    const a = wide ? 4.6 : 3.1
    const b = 6.5
    const px = wide ? viewW * 0.085 + a : a - 1.1
    actors.forEach((o, i) => {
      const angle = orbit + i * Math.PI
      const front = (Math.cos(angle) + 1) / 2
      const x = px - Math.cos(angle) * a - Math.sin(angle) * a * 0.9
      const z = Math.cos(angle) * b - Math.sin(angle) * b - b
      const opening = spill.actor === o
      const loose = opening ? 1 - spill.calm : 1 // it steadies itself while being opened
      const bob = still ? 0 : Math.sin(t * 0.9 + i * 2.1) * 0.28 * loose
      o.leaner.position.set(x, 10 + bob - (1 - rise) * 24, z)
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

    if (queued && Math.abs(orbitTarget - orbit) < 0.1 && spill.phase === 'idle') {
      spill.open(queued, !wide)
      queued = null
    }
    spill.update(dt)
  }

  // Scroll offset still applied to the scene: the hero scrolls with the page, the card is seen straight on
  const slide = () => (still ? 0 : window.scrollY * (1 - THREE.MathUtils.smoothstep(drop, 0, 0.8)))

  function fly(o, i) {
    const t = down === null || spill.actor === o ? 0 : landing.progress(drop, i)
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
    down = landing.check()
    const spilled = spill.phase !== 'idle'
    if (spilled && window.scrollY > 120) spill.reset() // tidy up before dropping
    const step = Math.min(dt, 1 / 30) // a slow frame must not make them jump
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
    canvas.style.maskImage = spilled ? `linear-gradient(#000 ${r.bottom - (wide ? 1 : 50)}px, transparent ${r.bottom}px)` : ''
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
  const resting = () => !still && (down ? drop === 1 : !visible && drop === 0)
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
    const hit = ray.intersectObjects(actors.map((o) => o.target), false)[0]
    return hit ? actors.find((o) => o.target === hit.object) : null
  }
  function openBottle(o) {
    if (still || spill.phase !== 'idle') return
    hovered = null
    surface.style.cursor = ''
    queued = o
    if (o.id !== current) onSelect?.(o.id)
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
    dragging = actors.find((o) => o.id === current)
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
  if (!still) drop = landing.check() ? 1 : 0 // the page may open part-way down
  if (!still) spill.warm(camera)
  run()

  return {
    /** Stand the bottle back up and clear the floor */
    reset() { spill.reset() },
    setActive(id) {
      if (id === current) return
      spill.reset()
      if (queued?.id !== id) queued = null
      current = id
      orbitTarget += Math.PI
      const o = actors.find((x) => x.id === id)
      // Arrive turning into the label rather than away from it, easing over from wherever it was facing
      const angle = (c) => c - 0.8 * Math.sin(c)
      const was = angle(o.clock) + o.drag + o.settle - angle(-3.4)
      o.settle = was - Math.PI * 2 * Math.round(was / (Math.PI * 2))
      o.clock = -3.4
      o.drag = 0
      o.velocity = 0
      if (still) draw()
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
