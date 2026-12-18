// Small rigid-body solver for round objects (the bottle and its cap) on a flat floor.
// Each object is a stack of rings around its own y axis, so it slides, bounces and rolls smoothly.
// Units are centimetres and seconds.
import * as THREE from 'three'

const UP = new THREE.Vector3(0, 1, 0)
const tmp = () => new THREE.Vector3()
const [e1, e2, ru, imp, vel, t1, t2, tan] = Array.from({ length: 8 }, tmp)
const dq = new THREE.Quaternion()

export class Rigid {
  /** rings: [height relative to the centre of mass, radius] */
  constructor({ rings, radius, height, bounce, friction, rollDrag, turnDrag }) {
    Object.assign(this, { rings, bounce, friction, rollDrag, turnDrag })
    this.p = tmp()
    this.v = tmp()
    this.w = tmp()
    this.q = new THREE.Quaternion()
    this.axis = tmp()
    // Inverse inertia per unit mass: across the axis, and around it
    this.iSide = 12 / (3 * radius * radius + height * height)
    this.iSpin = 2 / (radius * radius)
    this.asleep = false
    this.quiet = 0
    this.hit = 0 // hardest impact in the last step
    this.contacts = []
  }

  invInertia(v, out) {
    const along = v.dot(this.axis)
    return out.copy(v).multiplyScalar(this.iSide).addScaledVector(this.axis, along * (this.iSpin - this.iSide))
  }

  velocityAt(r, out) { return out.copy(this.w).cross(r).add(this.v) }

  push(r, j) {
    this.v.add(j)
    this.w.add(this.invInertia(t1.copy(r).cross(j), t2))
  }

  // How much velocity a unit push along n at r produces
  response(r, n) {
    this.invInertia(t1.copy(r).cross(n), t2)
    return 1 + t2.cross(r).dot(n)
  }

  step(dt, floor, gravity) {
    if (this.asleep) return
    this.v.y -= gravity * dt
    this.axis.copy(UP).applyQuaternion(this.q)
    this.hit = 0

    // Lowest point of every ring, plus three more so it can also stand flat
    e1.copy(this.axis).multiplyScalar(this.axis.y).sub(UP)
    if (e1.lengthSq() < 1e-6) e1.set(1, 0, 0).addScaledVector(this.axis, -this.axis.x)
    e1.normalize()
    e2.copy(this.axis).cross(e1)
    const contacts = this.contacts
    contacts.length = 0
    for (const [y, rad] of this.rings) for (const [a, b] of [[1, 0], [0, 1], [0, -1], [-1, 0]]) {
      ru.copy(this.axis).multiplyScalar(y).addScaledVector(e1, a * rad).addScaledVector(e2, b * rad)
      const depth = floor - (this.p.y + ru.y)
      if (depth <= 0) continue
      const r = ru.clone()
      const vn = this.velocityAt(r, vel).y
      this.hit = Math.max(this.hit, -vn)
      contacts.push({ r, jn: 0, want: (vn < -14 ? -vn * this.bounce : 0) + Math.min(14, Math.max(0, depth - 0.01) * 60) })
    }

    for (let k = 0; k < 8; k++) for (const c of contacts) {
      const vn = this.velocityAt(c.r, vel).y
      const jn = Math.max(0, c.jn + (c.want - vn) / this.response(c.r, UP))
      this.push(c.r, imp.set(0, jn - c.jn, 0))
      c.jn = jn
      this.velocityAt(c.r, tan)
      tan.y = 0
      const slip = tan.length()
      if (slip > 1e-4) {
        tan.divideScalar(slip)
        this.push(c.r, imp.copy(tan).multiplyScalar(-Math.min(slip / this.response(c.r, tan), this.friction * c.jn * 0.5)))
      }
    }

    if (contacts.length) {
      const spin = this.w.dot(this.axis)
      this.w.addScaledVector(this.axis, spin * (Math.exp(-this.rollDrag * dt) - 1))
      this.w.multiplyScalar(Math.exp(-this.turnDrag * dt))
      this.v.x *= Math.exp(-this.turnDrag * 0.5 * dt)
      this.v.z *= Math.exp(-this.turnDrag * 0.5 * dt)
    }
    this.p.addScaledVector(this.v, dt)
    const speed = this.w.length()
    if (speed > 1e-5) this.q.premultiply(dq.setFromAxisAngle(t1.copy(this.w).divideScalar(speed), speed * dt)).normalize()
    this.axis.copy(UP).applyQuaternion(this.q)

    this.quiet = contacts.length && this.v.lengthSq() < 1.2 && speed < 0.12 ? this.quiet + dt : 0
    if (this.quiet > 0.35) { this.asleep = true; this.v.set(0, 0, 0); this.w.set(0, 0, 0) }
  }
}
