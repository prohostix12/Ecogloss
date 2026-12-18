// Spilled shampoo. Two parts that hand volume to each other:
//  - the pour and splashes: particles drawn as one merged, smooth liquid surface
//  - the puddle: a height field that flows outwards, slowed by thickness and pinned at its edge like a real liquid
// Units are centimetres, so volumes are millilitres.
import * as THREE from 'three'

const NX = 168
const NZ = 100
const CELL = 0.4
const X0 = -38
const Z0 = -21
const MAX = 1600
const FILM = 0.05 // thinner than this counts as dry
const PUDDLE_GRAVITY = 300

// Shared look: green shampoo under the same softboxes as the bottles
const LOOK = /* glsl */ `
  float band(float v, float a, float b, float s) { return smoothstep(a - s, a + s, v) * (1. - smoothstep(b - s, b + s, v)); }
  vec3 room(vec3 d) {
    float az = degrees(atan(d.x, d.z));
    float l = mix(.5, .85, smoothstep(-.2, .7, d.y));
    l += band(abs(az), 128., 200., 14.) * band(d.y, .3, .52, .07) * .75;
    l += band(az, 12., 74., 5.) * band(d.y, -.4, .85, .08) * 1.5;
    l += band(az, 34., 44., 2.) * band(d.y, -.3, .8, .06) * 3.;
    l += band(az, -136., -82., 6.) * band(d.y, -.4, .8, .1) * .9;
    return vec3(l);
  }
  vec3 shampoo(float depth) {
    vec3 thin = vec3(.3, .68, .14), deep = vec3(.008, .2, .035);
    return mix(thin, deep, 1. - exp(-depth * 1.5));
  }
  float fresnel(float c) { return .03 + .97 * pow(1. - clamp(c, 0., 1.), 5.); }
`

export function createLiquid({ renderer, scene, floor }) {
  // ---------- puddle ----------
  const size = NX * NZ
  const h = new Float32Array(size)
  const u = new Float32Array(size) // speed across the face to the next cell in x
  const w = new Float32Array(size) // and in z
  const soft = new Float32Array(size)
  const soft2 = new Float32Array(size)
  const grip = new Float32Array(size) // how much liquid must build up before the edge creeps on
  const hash = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v) }
  const noise = (x, y) => {
    const [i, j] = [Math.floor(x), Math.floor(y)]
    const [f, g] = [x - i, y - j].map((t) => t * t * (3 - 2 * t))
    return (hash(i, j) * (1 - f) + hash(i + 1, j) * f) * (1 - g) + (hash(i, j + 1) * (1 - f) + hash(i + 1, j + 1) * f) * g
  }
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) grip[j * NX + i] = 0.15 + 0.11 * noise(i / 19, j / 19) + 0.03 * noise(i / 6 + 9, j / 6)
  const half = new Uint16Array(size)
  const map = new THREE.DataTexture(half, NX, NZ, THREE.RedFormat, THREE.HalfFloatType)
  map.minFilter = map.magFilter = THREE.LinearFilter
  map.needsUpdate = true

  const mirror = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 })
  const uniforms = {
    map: { value: map }, mirror: { value: mirror.texture }, screen: { value: new THREE.Vector2(1, 1) }, fade: { value: 1 },
    a: { value: new THREE.Vector3() }, b: { value: new THREE.Vector3() }, c: { value: new THREE.Vector3() },
  }
  const geo = new THREE.PlaneGeometry(NX * CELL, NZ * CELL, NX - 1, NZ - 1)
  geo.rotateX(-Math.PI / 2)
  geo.translate(X0 + (NX * CELL) / 2, floor, Z0 + (NZ * CELL) / 2)
  const HEIGHT = /* glsl */ `
    uniform sampler2D map;
    const vec2 N = vec2(${NX}., ${NZ}.);
    // smooth (B-spline) lookup, so the grid never shows
    float raw(vec2 uv) {
      vec2 p = uv * N - .5, f = fract(p), i = floor(p);
      vec2 w0 = (1. - f) * (1. - f) * (1. - f) / 6., w1 = (4. - 6. * f * f + 3. * f * f * f) / 6., w3 = f * f * f / 6., w2 = 1. - w0 - w1 - w3;
      vec2 s0 = w0 + w1, s1 = w2 + w3, o0 = (i - .5 + w1 / s0) / N, o1 = (i + 1.5 + w3 / s1) / N;
      return s0.y * (s0.x * texture2D(map, o0).r + s1.x * texture2D(map, vec2(o1.x, o0.y)).r)
           + s1.y * (s0.x * texture2D(map, vec2(o0.x, o1.y)).r + s1.x * texture2D(map, o1).r);
    }
    // rounded, beaded edge from surface tension
    float rise(float v) { float d = max(0., v - ${FILM}); return sqrt(d * (d + .16)); }
  `
  const puddle = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    vertexShader: /* glsl */ `${HEIGHT}
      varying vec3 vP; varying vec2 vUv2;
      void main() {
        vUv2 = vec2((position.x - ${X0.toFixed(1)}) / ${(NX * CELL).toFixed(2)}, (position.z - ${Z0.toFixed(1)}) / ${(NZ * CELL).toFixed(2)});
        vec3 p = position; p.y += rise(raw(vUv2)) + .01; vP = p;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
      }`,
    fragmentShader: /* glsl */ `${HEIGHT}${LOOK}
      uniform sampler2D mirror; uniform vec2 screen; uniform float fade; uniform vec3 a, b, c;
      varying vec3 vP; varying vec2 vUv2;
      float toBottle(vec3 p) { vec3 ab = b - a; float t = clamp(dot(p - a, ab) / max(dot(ab, ab), .001), 0., 1.); return length(p - a - ab * t); }
      void main() {
        float v = raw(vUv2), edge = v - ${FILM};
        float cover = smoothstep(0., max(fwidth(v) * 1.5, .004), edge);
        if (cover <= .003) discard;
        vec2 e = .6 / N; float s = 1.2 * ${CELL};
        vec3 n = normalize(vec3(rise(raw(vUv2 - vec2(e.x, 0.))) - rise(raw(vUv2 + vec2(e.x, 0.))), s, rise(raw(vUv2 - vec2(0., e.y))) - rise(raw(vUv2 + vec2(0., e.y)))));
        vec3 V = normalize(cameraPosition - vP), R = reflect(-V, n); R.y = abs(R.y);
        float ndv = max(dot(n, V), 0.), thick = rise(v);
        vec3 body = shampoo(thick * 4.4 + .2);
        body *= .78 + .5 * max(dot(n, normalize(vec3(.5, .62, .6))), 0.);
        float shade = mix(.5, 1., smoothstep(1.6, 5.5, toBottle(vP))) * mix(.6, 1., smoothstep(.8, 2.8, length(vP - c)));
        vec2 at = gl_FragCoord.xy / screen + n.xz * vec2(.05, -.09);
        vec4 m = texture2D(mirror, at);
        vec3 refl = mix(room(R) * .8, m.rgb / max(m.a, .001), clamp(m.a, 0., 1.));
        float F = min(fresnel(ndv), .45);
        vec3 col = body * shade * (1. - F) + refl * F;
        vec3 H = normalize(V + normalize(vec3(.55, .55, .35)));
        col += pow(max(dot(n, H), 0.), 240.) * 1.6;
        gl_FragColor = vec4(col, cover * mix(.8, .985, 1. - exp(-thick * 9.)) * fade);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }))
  puddle.frustumCulled = false
  puddle.renderOrder = 2
  puddle.visible = false
  scene.add(puddle)

  const cellAt = (x, z) => {
    const i = Math.floor((x - X0) / CELL)
    const j = Math.floor((z - Z0) / CELL)
    return i < 1 || j < 1 || i > NX - 3 || j > NZ - 3 ? -1 : j * NX + i
  }

  function land(x, z, vol, vx, vz) {
    const k = cellAt(x, z)
    if (k < 0) return
    const fx = (x - X0) / CELL - Math.floor((x - X0) / CELL)
    const fz = (z - Z0) / CELL - Math.floor((z - Z0) / CELL)
    const d = vol / (CELL * CELL)
    h[k] += d * (1 - fx) * (1 - fz)
    h[k + 1] += d * fx * (1 - fz)
    h[k + NX] += d * (1 - fx) * fz
    h[k + NX + 1] += d * fx * fz
    // the pour drags the puddle along with it
    const share = Math.min(0.5, d / (h[k] + 0.2))
    u[k] += (vx - u[k]) * share * 0.5
    w[k] += (vz - w[k]) * share * 0.5
  }

  function flow(dt) {
    for (let j = 1; j < NZ - 1; j++) for (let i = 1; i < NX - 1; i++) {
      const k = j * NX + i
      const a = h[k]
      for (let dir = 0; dir < 2; dir++) {
        const n = dir ? k + NX : k + 1
        const vel = dir ? w : u
        const b = h[n]
        if (a < 1e-4 && b < 1e-4) { vel[k] = 0; continue }
        let s = vel[k] - (dt * PUDDLE_GRAVITY * (b - a)) / CELL
        const from = s > 0 ? a : b
        const to = s > 0 ? b : a
        if (from < grip[k] && to < from) { vel[k] = 0; continue } // surface tension holds the edge
        s /= 1 + (dt * 1.7) / (from * from + 0.02) // thin layers drag on the floor
        let move = (s * from * dt) / CELL
        const most = 0.2 * from
        if (move > most) move = most
        else if (move < -most) move = -most
        vel[k] = s
        h[k] -= move
        h[n] += move
      }
    }
  }

  function upload() {
    // light blur, then to the GPU
    for (let j = 1; j < NZ - 1; j++) for (let i = 1, k = j * NX + 1; i < NX - 1; i++, k++) soft[k] = h[k] * 0.5 + (h[k - 1] + h[k + 1]) * 0.25
    for (let j = 1; j < NZ - 1; j++) for (let i = 1, k = j * NX + 1; i < NX - 1; i++, k++) {
      soft2[k] = soft[k] * 0.5 + (soft[k - NX] + soft[k + NX]) * 0.25
      half[k] = THREE.DataUtils.toHalfFloat(soft2[k])
    }
    map.needsUpdate = true
  }

  // ---------- pour and splashes ----------
  const pos = new Float32Array(MAX * 4) // xyz, radius
  const vel = new Float32Array(MAX * 4) // xyz, volume
  let count = 0
  const dropGeo = new THREE.InstancedBufferGeometry()
  dropGeo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3))
  dropGeo.setIndex([0, 1, 2, 0, 2, 3])
  const aPos = new THREE.InstancedBufferAttribute(pos, 4).setUsage(THREE.DynamicDrawUsage)
  const aVel = new THREE.InstancedBufferAttribute(vel, 4).setUsage(THREE.DynamicDrawUsage)
  dropGeo.setAttribute('drop', aPos)
  dropGeo.setAttribute('speed', aVel)
  // Every drop adds its outline, surface direction and thickness; where drops overlap they melt together.
  const drops = new THREE.Mesh(dropGeo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: /* glsl */ `
      attribute vec4 drop, speed; varying vec2 vQ; varying vec4 vAxis; varying float vR;
      void main() {
        vec4 c = viewMatrix * vec4(drop.xyz, 1.);
        vec2 s = (viewMatrix * vec4(speed.xyz, 0.)).xy; float l = length(s);
        vec2 d = l > 1. ? s / l : vec2(0., 1.); float k = 1. + min(l * .012, .9);
        vQ = position.xy; vAxis = vec4(d, -d.y, d.x); vR = drop.w;
        c.xy += (d * position.x * k + vec2(-d.y, d.x) * position.y / sqrt(k)) * drop.w * 1.75;
        gl_Position = projectionMatrix * c;
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vQ; varying vec4 vAxis; varying float vR;
      void main() {
        float r2 = dot(vQ, vQ); if (r2 > 1.) discard;
        float f = (1. - r2) * (1. - r2);
        vec2 n = vAxis.xy * vQ.x + vAxis.zw * vQ.y;
        gl_FragColor = vec4(f, f * n * 1.5, f * vR);
      }`,
  }))
  drops.frustumCulled = false
  const dropScene = new THREE.Scene()
  dropScene.add(drops)
  const field = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType })
  const depthOnly = new THREE.MeshBasicMaterial({ colorWrite: false })

  const surface = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: { field: { value: field.texture }, fade: uniforms.fade, tanHalf: { value: new THREE.Vector2() } },
    transparent: true, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 vUv2; void main() { vUv2 = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: /* glsl */ `${LOOK}
      uniform sampler2D field; uniform float fade; uniform vec2 tanHalf; varying vec2 vUv2;
      void main() {
        vec4 f = texture2D(field, vUv2);
        float cover = smoothstep(.22, .36, f.r); if (cover < .004) discard;
        vec2 xy = f.gb / f.r; float l = length(xy); xy *= min(1., .97 / max(l, .001));
        // near the outline the surface always turns away from us
        vec3 n = normalize(vec3(xy, sqrt(max(.04, 1. - dot(xy, xy)))));
        vec3 V = -normalize(vec3((vUv2 * 2. - 1.) * tanHalf, -1.));
        mat3 toWorld = transpose(mat3(viewMatrix));
        vec3 N = toWorld * n, VW = toWorld * V, R = reflect(-VW, N);
        float F = min(fresnel(dot(n, V)), .4);
        vec3 body = shampoo(.55 + min(f.a, 3.) * 1.2) * (.8 + .55 * max(dot(N, normalize(vec3(.5, .62, .6))), 0.));
        // light bending through the far side of the liquid
        body += vec3(.1, .26, .05) * pow(max(0., -N.y * .6 + .4), 2.);
        vec3 col = mix(body, room(R), F) + pow(max(dot(N, normalize(VW + normalize(vec3(.55, .55, .5)))), 0.), 90.) * 1.1;
        gl_FragColor = vec4(col, cover * .97 * fade);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }))
  surface.frustumCulled = false
  surface.renderOrder = 10
  surface.visible = false
  scene.add(surface)

  function emit(x, y, z, vx, vy, vz, radius, vol) {
    if (count >= MAX) return
    const k = count++ * 4
    pos[k] = x; pos[k + 1] = y; pos[k + 2] = z; pos[k + 3] = radius
    vel[k] = vx; vel[k + 1] = vy; vel[k + 2] = vz; vel[k + 3] = vol
  }

  function fall(dt, gravity) {
    for (let n = count - 1; n >= 0; n--) {
      const k = n * 4
      vel[k + 1] -= gravity * dt
      pos[k] += vel[k] * dt
      pos[k + 1] += vel[k + 1] * dt
      pos[k + 2] += vel[k + 2] * dt
      const c = cellAt(pos[k], pos[k + 2])
      if (pos[k + 1] > floor + (c < 0 ? 0 : h[c]) + pos[k + 3] * 0.2) continue
      const [x, z, vx, vy, vz, r, vol] = [pos[k], pos[k + 2], vel[k], vel[k + 1], vel[k + 2], pos[k + 3], vel[k + 3]]
      count--
      for (let m = 0; m < 4; m++) { pos[k + m] = pos[count * 4 + m]; vel[k + m] = vel[count * 4 + m] }
      land(x, z, vol, vx, vz)
      // a fast landing throws up a crown of small drops
      if (vy < -55 && r > 0.2 && Math.random() < 0.3) for (let m = 0; m < 2; m++) {
        const a = Math.random() * Math.PI * 2
        const s = 8 + Math.random() * 26
        emit(x, floor + 0.3, z, vx * 0.35 + Math.cos(a) * s, 22 + Math.random() * 48, vz * 0.35 + Math.sin(a) * s, 0.09 + Math.random() * 0.1, 0.05)
      }
    }
  }

  const buffer = new THREE.Vector2()
  return {
    emit,
    get active() { return puddle.visible },
    start() { puddle.visible = surface.visible = true; uniforms.fade.value = 1 },
    step(dt, gravity) { fall(dt, gravity); flow(dt) },
    setFade(v) { uniforms.fade.value = v },
    /** Where the bottle (a to b) and cap (c) sit, for their shadows on the puddle */
    setShade(a, b, c) { uniforms.a.value.copy(a); uniforms.b.value.copy(b); uniforms.c.value.copy(c) },
    clear() {
      puddle.visible = surface.visible = false
      count = 0
      h.fill(0); u.fill(0); w.fill(0); half.fill(0)
      map.needsUpdate = true
    },
    /** Draw the helper images for this frame: the bottles' reflection, and the merged pour. */
    prepare(camera, stage, hide) {
      upload()
      renderer.getDrawingBufferSize(buffer)
      uniforms.screen.value.copy(buffer)
      mirror.setSize(buffer.x >> 1, buffer.y >> 1)
      field.setSize(Math.round(buffer.x * 0.75), Math.round(buffer.y * 0.75))
      const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
      surface.material.uniforms.tanHalf.value.set(t * camera.aspect, t)
      aPos.needsUpdate = aVel.needsUpdate = true
      dropGeo.instanceCount = count

      const shown = hide.map((o) => o.visible)
      hide.forEach((o) => { o.visible = false })
      puddle.visible = surface.visible = false

      renderer.setRenderTarget(field)
      renderer.clear()
      if (count) {
        scene.overrideMaterial = depthOnly
        renderer.render(scene, camera) // bottles hide the liquid behind them
        scene.overrideMaterial = null
        renderer.autoClear = false
        renderer.render(dropScene, camera)
        renderer.autoClear = true
      }

      stage.scale.y = -1
      stage.position.y = 2 * (floor + 0.15)
      stage.updateMatrixWorld(true)
      renderer.setRenderTarget(mirror)
      renderer.clear()
      renderer.render(scene, camera)
      renderer.setRenderTarget(null)
      stage.scale.y = 1
      stage.position.y = 0
      stage.updateMatrixWorld(true)

      hide.forEach((o, i) => { o.visible = shown[i] })
      puddle.visible = surface.visible = true
    },
    dispose() {
      for (const m of [puddle, drops, surface]) { m.geometry.dispose(); m.material.dispose() }
      depthOnly.dispose(); map.dispose(); mirror.dispose(); field.dispose()
    },
  }
}
