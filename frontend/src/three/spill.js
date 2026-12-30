// What happens when a cap is clicked: it unscrews, pops off and rolls away, the bottle loses its balance,
// falls over, and the shampoo runs out across the floor. Cap, bottle and liquid are simulated, not keyframed.
import * as THREE from 'three'
import { PIVOT } from './bottle.js'
import { createLiquid } from './liquid.js'
import { Rigid } from './rigid.js'

const GRAVITY = 430 // real is 981 cm/s²; a little slow motion reads better on screen
const STEP = 1 / 480
const TURNS = 2.25
const THREAD = 0.42 // rise per turn, same as the thread on the neck
const VOLUME = 250 // ml that runs out; the rest stays in the bottle lying on its side

const ease = (x) => { const t = THREE.MathUtils.clamp(x, 0, 1); return t * t * t * (t * (t * 6 - 15) + 10) }
const UP = new THREE.Vector3(0, 1, 0)

export function createSpill({ renderer, scene, stage, floor, capShadow, shadows, onPhase }) {
  const liquid = createLiquid({ renderer, scene, floor })
  // The shapes they roll on are set from each bottle's own measurements (userData.spill, see bottle.js) when it's opened
  const bottle = new Rigid({ rings: [], radius: 2.5, height: 17, bounce: 0.24, friction: 0.16, rollDrag: 5, turnDrag: 1.1 })
  const cap = new Rigid({ rings: [], radius: 1.5, height: 3.4, bounce: 0.42, friction: 0.3, rollDrag: 0.75, turnDrag: 0.35 })
  let size = null // the opened bottle's measurements

  let phase = 'idle'
  let actor = null
  let capMesh = null
  let capHome = 0
  let t = 0
  let left = 0
  let volume = VOLUME
  let owed = 0
  let backlog = 0
  let splashed = false
  let view = 0
  let calm = 0
  let spinFrom = 0
  let spinTo = 0
  let narrow = false
  const roll = 0.75
  const from = { p: new THREE.Vector3(), q: new THREE.Quaternion(), cp: new THREE.Vector3(), cq: new THREE.Quaternion() }
  const [mouth, down, side, v, a, b] = Array.from({ length: 6 }, () => new THREE.Vector3())
  const qHome = new THREE.Quaternion()

  const setPhase = (p) => { phase = p; onPhase?.(p) }

  function open(o, isNarrow) {
    if (phase !== 'idle') return
    actor = o
    narrow = isNarrow
    capMesh = o.bottle.userData.cap
    capHome = o.capHome
    size = o.bottle.userData.spill
    // rings measured from the base, made relative to each body's centre of mass
    bottle.rings = size.rings.map(([y, r]) => [y - size.balance, r])
    cap.rings = size.capRings.map(([y, r]) => [y - size.capMid, r])
    t = 0
    spinFrom = o.spinner.rotation.y
    spinTo = Math.round(spinFrom / (Math.PI * 2)) * Math.PI * 2 // label to the front
    setPhase('opening')
  }

  function pop() {
    const { leaner } = actor
    leaner.updateWorldMatrix(true, true)
    stage.attach(capMesh)
    bottle.q.copy(leaner.quaternion)
    bottle.axis.copy(UP).applyQuaternion(bottle.q)
    bottle.p.copy(leaner.position).addScaledVector(bottle.axis, size.balance - PIVOT)
    bottle.v.set(narrow ? 10 : 11, 0, narrow ? -8 : 0)
    // The kick from the cap tips the bottle the other way
    if (narrow) bottle.w.set(3.5, 0, 2.5)
    else bottle.w.set(0.75, 0, 3)
    bottle.w.multiplyScalar(size.tip ?? 1) // a wider, lower bottle needs a harder push to go over
    cap.q.copy(capMesh.quaternion)
    cap.axis.copy(UP).applyQuaternion(cap.q)
    cap.p.copy(capMesh.position).addScaledVector(cap.axis, size.capMid)
    // Thrown clear of the falling bottle, so it lands on its rim, rolls and settles in view
    cap.v.copy(bottle.axis).multiplyScalar(60).add(v.set(narrow ? 32 : 34, 0, narrow ? 0 : 12))
    cap.w.copy(cap.axis).multiplyScalar(11).add(v.set(0, 0, -8))
    for (const r of [bottle, cap]) { r.asleep = false; r.quiet = 0 }
    volume = narrow ? 120 : VOLUME // less floor to cover on a phone
    left = volume
    owed = backlog = t = 0
    splashed = false
    liquid.start()
    setPhase('spilling')
  }

  // Stop the cap sinking into the fallen bottle
  function keepApart() {
    const along = THREE.MathUtils.clamp(v.copy(cap.p).sub(bottle.p).dot(bottle.axis), -size.balance, size.reach - size.balance)
    a.copy(bottle.p).addScaledVector(bottle.axis, along)
    v.copy(cap.p).sub(a)
    const gap = v.length() - size.gap
    if (gap >= 0) return
    v.normalize()
    cap.p.addScaledVector(v, -gap * 0.05)
    const into = cap.v.dot(v) - bottle.v.dot(v)
    if (into < 0) { cap.v.addScaledVector(v, -1.05 * into); bottle.v.addScaledVector(v, 0.04 * into) }
    cap.asleep = false
  }

  function pour(dt) {
    const tilt = bottle.axis.y
    mouth.copy(bottle.axis).multiplyScalar(size.mouthY - size.balance)
    bottle.velocityAt(mouth, v)
    mouth.add(bottle.p)
    down.copy(bottle.axis).multiplyScalar(tilt).sub(UP).normalize()
    side.copy(bottle.axis).cross(down)

    if (!splashed && t > 0.25 && bottle.hit > 45 && tilt < 0.4) {
      // the fall slams a burst out of the neck
      splashed = true
      for (let n = 0; n < 110; n++) {
        const s = 18 + Math.random() * 62
        const r = 0.12 + Math.random() ** 2 * 0.3
        liquid.emit(
          mouth.x, mouth.y + Math.random() * 0.5, mouth.z,
          bottle.axis.x * s + side.x * (Math.random() - 0.5) * 46, 12 + Math.random() * 62, bottle.axis.z * s + side.z * (Math.random() - 0.5) * 46,
          r, 0.05 + r * 0.35,
        )
        left -= 0.1
      }
    }
    if (left <= 0 || tilt > 0.45) return
    const fill = left / volume
    // Air gulps back in as liquid leaves, so the flow pulses
    const gulp = 0.84 + 0.2 * Math.sin(t * 19 + Math.sin(t * 5.3) * 1.4) * Math.min(1, fill * 2)
    const rate = (150 * Math.sqrt(fill) + 3) * gulp * THREE.MathUtils.clamp((0.45 - tilt) * 3, 0, 1)
    left -= rate * dt
    owed += (rate * dt) / 0.17
    const speed = 9 + rate * 0.1
    const spread = Math.min(1, 0.35 + fill)
    while (owed >= 1) {
      owed--
      const x = (Math.random() - 0.5) * 1.15 * spread
      const y = 0.62 - Math.random() * 0.95 * spread
      const back = Math.random() * 0.5
      liquid.emit(
        mouth.x + side.x * x + down.x * y - bottle.axis.x * back, mouth.y + side.y * x + down.y * y - bottle.axis.y * back, mouth.z + side.z * x + down.z * y - bottle.axis.z * back,
        v.x + bottle.axis.x * speed + (Math.random() - 0.5) * 3 + side.x * x * 4, v.y + bottle.axis.y * speed + (Math.random() - 0.5) * 2, v.z + bottle.axis.z * speed + (Math.random() - 0.5) * 3 + side.z * x * 4,
        0.3 + Math.random() * 0.16, 0.17,
      )
    }
  }

  function simulate(dt) {
    backlog = Math.min(backlog + dt, 0.05)
    while (backlog >= STEP * 2) {
      backlog -= STEP * 2
      for (let n = 0; n < 2; n++) {
        bottle.step(STEP, floor, GRAVITY)
        cap.step(STEP, floor, GRAVITY)
        if (t > 0.3) keepApart()
        pour(STEP)
        t += STEP
      }
      if (t < 16) liquid.step(STEP * 2, GRAVITY)
    }
    const { leaner } = actor
    // it rolls a little as it lands, leaving the label facing up
    actor.spinner.rotation.y = spinTo + roll * THREE.MathUtils.smoothstep(t, 0.15, 0.95)
    leaner.quaternion.copy(bottle.q)
    leaner.position.copy(bottle.p).addScaledVector(bottle.axis, PIVOT - size.balance)
    capMesh.quaternion.copy(cap.q)
    capMesh.position.copy(cap.p).addScaledVector(cap.axis, -size.capMid)
    // the level inside drops back from the mouth
    actor.bottle.userData.liquid.position.y = size.liquidLow + (size.liquidRest - size.liquidLow) * THREE.MathUtils.smoothstep(left / volume, 0.02, 0.5)
  }

  function finish() {
    const { bottle: model, spinner } = actor
    model.add(capMesh)
    capMesh.position.set(0, 0, 0)
    capMesh.rotation.set(0, capHome, 0)
    model.userData.liquid.position.y = size.liquidRest
    spinner.rotation.y = 0
    Object.assign(actor, { clock: 0, drag: 0, velocity: 0, settle: 0 })
    liquid.clear()
    capShadow.material.opacity = 0
    actor = null
    calm = view = 0
    setPhase('idle')
  }

  return {
    get phase() { return phase },
    get actor() { return actor },
    get view() { return ease(view) },
    get calm() { return calm },
    open,
    reset() {
      if (phase === 'idle' || phase === 'resetting') return
      const { leaner, bottle: model } = actor
      from.p.copy(leaner.position)
      from.q.copy(leaner.quaternion)
      leaner.updateWorldMatrix(true, true)
      model.attach(capMesh)
      from.cp.copy(capMesh.position)
      from.cq.copy(capMesh.quaternion)
      spinFrom = actor.spinner.rotation.y
      t = 0
      setPhase('resetting')
    },
    cancel() { if (phase !== 'idle') finish() },

    /** Runs after the bottles have their normal pose for the frame, and takes over the one being opened. */
    update(dt) {
      if (phase === 'idle') return
      const { leaner, spinner, shadow } = actor
      if (phase === 'opening') {
        t += dt
        calm = Math.min(1, calm + dt * 2)
        const k = ease((t - 0.55) / 1.6)
        const turn = k * TURNS * Math.PI * 2
        // the bottle twists slightly against the cap, as if held
        spinner.rotation.y = THREE.MathUtils.lerp(spinFrom, spinTo, ease(t / 0.75)) - Math.sin(turn * 0.89) * 0.07 * Math.sin(Math.PI * k)
        capMesh.rotation.y = capHome + turn
        capMesh.position.y = k * TURNS * THREAD
        view = THREE.MathUtils.clamp((t - 0.9) / 1.9, 0, 1)
        if (t > 2.12) pop()
        return
      }
      if (phase === 'resetting') {
        t += dt
        const k = ease(t / 1.35)
        qHome.copy(leaner.quaternion)
        leaner.position.lerpVectors(from.p, a.copy(leaner.position), k)
        leaner.position.y += Math.sin(Math.PI * k) * 2.5
        leaner.quaternion.slerpQuaternions(from.q, qHome, k)
        const c = ease((t - 0.25) / 1.15)
        capMesh.position.lerpVectors(from.cp, b.set(0, 0, 0), c)
        capMesh.position.y += Math.sin(Math.PI * c) * 3
        capMesh.quaternion.slerpQuaternions(from.cq, qHome.setFromAxisAngle(UP, capHome), c)
        spinner.rotation.y = THREE.MathUtils.lerp(spinFrom, spinTo, k)
        view = Math.max(0, view - dt / 1.35)
        calm = Math.max(0, 1 - k)
        liquid.setFade(1 - ease(t / 0.7))
        capShadow.material.opacity = 0.8 * (1 - c)
        shadow.material.opacity *= k
        if (t > 1.5) finish()
        return
      }
      view = Math.min(1, view + dt / 1.9)
      simulate(dt)

      // Soft shadows that stretch under the fallen bottle and follow the cap
      const flat = Math.sqrt(Math.max(0, 1 - bottle.axis.y ** 2))
      shadow.position.set(bottle.p.x + bottle.axis.x * 0.6, floor, bottle.p.z + bottle.axis.z * 0.6)
      shadow.rotation.z = Math.atan2(-bottle.axis.z, bottle.axis.x)
      shadow.scale.set(1 + flat * 0.95, 1 - flat * 0.22, 1)
      shadow.material.opacity = 0.95
      const lift = Math.max(0, cap.p.y - floor - 1.6)
      capShadow.position.set(cap.p.x, floor + 0.005, cap.p.z)
      capShadow.scale.setScalar(0.48 + lift * 0.02)
      capShadow.material.opacity = 0.95 / (1 + lift * 0.35)
      a.copy(bottle.p).addScaledVector(bottle.axis, -size.balance)
      b.copy(bottle.p).addScaledVector(bottle.axis, size.reach - size.balance)
      liquid.setShade(a, b, cap.p)
      if (phase === 'spilling' && t > 6.5) setPhase('done')
    },
    /** Draw the liquid once while the page loads, so the first spill doesn't stutter */
    warm(camera) {
      liquid.start()
      liquid.emit(0, 5, 0, 0, 0, 0, 0.3, 0)
      liquid.prepare(camera, stage, shadows)
      renderer.render(scene, camera)
      liquid.clear()
    },
    /** Extra passes needed just before the main render */
    prepare(camera) { if (liquid.active) liquid.prepare(camera, stage, shadows) },
    dispose() {
      if (capMesh && actor) actor.bottle.add(capMesh)
      liquid.dispose()
    },
  }
}
