// Product-photo lighting: softboxes placed where the reflections on the cap show them in the client's photo.
import * as THREE from 'three'

export function createStudio(renderer) {
  const room = new THREE.Scene()
  const add = (from, to, low, high, level) => {
    // a curved light panel; angles are degrees around the bottle, 0 = towards the camera
    const rad = Math.PI / 180
    const g = new THREE.CylinderGeometry(10, 10, high - low, 24, 1, true, from * rad, (to - from) * rad)
    g.translate(0, (high + low) / 2, 0)
    room.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(level, level, level), side: THREE.DoubleSide })))
  }
  room.background = new THREE.Color(0.05, 0.05, 0.05)
  add(12, 74, -7, 13, 3.6) // key
  add(34, 44, -5, 12, 11) // hot strip inside the key
  add(-136, -82, -8, 12, 1.2) // back left
  add(96, 165, -8, 12, 1.0) // back right rim
  const roof = new THREE.Mesh(new THREE.CircleGeometry(7, 32), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.6, 1.6) }))
  roof.rotation.x = Math.PI / 2
  roof.position.y = 13
  room.add(roof)

  const pmrem = new THREE.PMREMGenerator(renderer)
  const target = pmrem.fromScene(room, 0.012)
  pmrem.dispose()
  room.traverse((o) => { o.geometry?.dispose(); o.material?.dispose() })
  return target
}

export function addLights(scene) {
  const fill = new THREE.HemisphereLight('#ffffff', '#b8b8b8', 0.95)
  const key = new THREE.DirectionalLight('#ffffff', 0.7)
  key.position.set(5, 3, 6)
  scene.add(fill, key)
}
