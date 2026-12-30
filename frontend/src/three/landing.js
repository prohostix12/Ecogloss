// The drop from the hero on to a product card: when it should happen, and the exact path and pose that
// line the 3D bottles up with the same bottles in that card's photo. Each product in the hero has its own card,
// marked data-bottle-landing="<its key>" (see GROUPS in heroStage.js).
// Everything is worked out in page positions, so scrolling during the drop can't make the bottles shake or trail.
import * as THREE from 'three'

// Centre line of each bottle in its card's cut-out photo (1080 x 1080): middle of the base, middle of the cap top
const PHOTO = {
  utr: { base: [461.6, 801], top: [344.3, 139.3] }, // foam-cannon-1
  clr: { base: [667.6, 947.5], top: [695, 273] },
  pro: { base: [642.3, 797.7], top: [98.1, 307] }, // premium-wash-1, both lying down
  'pro-green': { base: [938.2, 818.4], top: [509.1, 240.6] },
  premium: { base: [547.1, 968.5], top: [507.2, 109.4] }, // ecogloss-premium-car-shampoo-1
}
const BOTTLE = 20.25
const GRIP = 10.16 // the bottles are positioned by the point about this far above their base
const FIT = 0.985 // allows for the perspective in the photo
const STAGGER = 0.07 // the second bottle follows just behind the first
const FRONT = new THREE.Vector3(0, 0, 1)

const clamp = (v) => Math.min(1, Math.max(0, v))
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t) }
const mix = (a, b, t) => a + (b - a) * t

export function createLanding({ canvas, camera }) {
  let key = null // which product's card to land on
  let card = null
  let rect = null
  let down = false
  const eye = new THREE.Vector3()
  const ahead = new THREE.Vector3()
  const ray = new THREE.Vector3()
  const face = new THREE.Quaternion()
  const lean = new THREE.Quaternion()
  const goal = new THREE.Quaternion()

  return {
    /** Land on this product's card from now on (only changed while the bottles are up in the hero) */
    aim(next) {
      if (next === key) return
      card?.style.removeProperty('--stage')
      key = next
      card = null
      down = false
    },
    /** Should the bottles be on the card? null when there is no card to land on. */
    check() {
      if (!card?.isConnected) card = key == null ? null : document.querySelector(`[data-bottle-landing="${key}"]`)
      if (!card) return null
      rect = card.getBoundingClientRect()
      const edge = window.innerHeight
      // Drop once a good part of the photo is showing; go back only after it has left the screen again
      if (rect.top + rect.height * 0.35 < edge) down = true
      else if (rect.top > edge) down = false
      return down
    },
    /** How far bottle i is through its own fall (0 to 1), from the progress of the whole drop */
    progress: (drop, i) => clamp((drop - i * STAGGER) / (1 - STAGGER)),
    /**
     * Move a posed bottle along its fall. `rise` is how far (px) its hero position is currently drawn
     * from where it sits on the page; `top` is where the canvas starts in the window; `unit` is world
     * units per pixel at `depth`.
     */
    place(body, id, t, { rise, top, depth, unit }) {
      const W = canvas.clientWidth
      const H = canvas.clientHeight
      // The card shows the square photo whole and centred (object-contain), so find that square inside the card
      const side = Math.min(rect.width, rect.height)
      const left = rect.left + (rect.width - side) / 2
      const above = rect.top + (rect.height - side) / 2
      const k = side / 1080
      const [bx, by] = PHOTO[id].base
      const [tx, ty] = PHOTO[id].top
      const m = GRIP / BOTTLE

      eye.copy(camera.position)
      camera.getWorldDirection(ahead)
      const homeDepth = ray.copy(body.position).sub(eye).dot(ahead)
      ray.copy(body.position).project(camera)
      const x0 = ((ray.x + 1) / 2) * W
      const y0 = ((1 - ray.y) / 2) * H + rise
      const x1 = left + mix(bx, tx, m) * k
      const y1 = above - top + mix(by, ty, m) * k

      // Picks up speed like something falling, then settles softly
      const fall = 1 - (1 - t * t) ** 2.4
      const drift = smooth(0, 1, t)
      const x = mix(x0, x1, drift)
      const y = mix(y0, y1, fall)

      ray.set((x / W) * 2 - 1, 1 - (y / H) * 2, 0.5).unproject(camera).sub(eye).normalize()
      body.position.copy(ray).multiplyScalar(mix(homeDepth, depth, drift) / ray.dot(ahead)).add(eye)

      // Face the viewer squarely, as in the photo, then lean
      ray.applyQuaternion(face.copy(camera.quaternion).invert()).negate()
      face.setFromUnitVectors(FRONT, ray)
      lean.setFromAxisAngle(FRONT, Math.atan2(bx - tx, by - ty))
      body.quaternion.slerp(goal.copy(camera.quaternion).multiply(face).multiply(lean), drift)

      // Arrives a touch closer to the viewer, then is set down on the card
      const size = (Math.hypot(tx - bx, ty - by) * k * unit * FIT) / BOTTLE
      body.scale.setScalar(mix(1, size, drift) * (1 + 0.07 * Math.sin(Math.PI * smooth(0.45, 1, t))))
      return drift
    },
    /** Where to hold the canvas (from the top of the window) so the landed bottles are fully inside it */
    rest: () => rect.top + rect.height / 2 - canvas.clientHeight / 2,
    /** The card hides its own picture of the bottles while the 3D ones are out */
    clear() {
      card?.style.setProperty('--stage', 1)
    },
    release() {
      card?.style.removeProperty('--stage')
    },
  }
}
