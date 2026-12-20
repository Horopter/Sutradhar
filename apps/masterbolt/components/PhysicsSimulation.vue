<template>
  <div ref="containerRef" class="w-full rounded-lg overflow-hidden bg-gradient-to-br from-slate-900 to-black relative" :style="{ height: height + 'px' }">
    <canvas ref="canvasRef" class="w-full h-full"></canvas>
    <div v-if="showControls" class="absolute top-4 left-4 text-white/80 bg-black/50 p-3 rounded-lg backdrop-blur-sm text-xs">
      <p class="mb-1">{{ title }}</p>
      <p class="opacity-70">{{ instructions }}</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted, watch } from 'vue'
import * as THREE from 'three'

interface Props {
  simulationType: 'wave' | 'gravity' | 'electric-field' | 'magnetic-field' | 'projectile' | 'pendulum' | 'spring'
  title?: string
  instructions?: string
  height?: number
  showControls?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  title: 'Physics Simulation',
  instructions: 'Interactive 3D visualization',
  height: 400,
  showControls: true
})

const containerRef = ref<HTMLElement | null>(null)
const canvasRef = ref<HTMLCanvasElement | null>(null)

let scene: THREE.Scene
let camera: THREE.PerspectiveCamera
let renderer: THREE.WebGLRenderer
let animationId: number
let simulation: any = null

const init = (): (() => void) => {
  if (!canvasRef.value || !containerRef.value) return () => {}

  scene = new THREE.Scene()
  scene.background = new THREE.Color(0x0a0a0a)
  scene.fog = new THREE.FogExp2(0x0a0a0a, 0.02)
  
  camera = new THREE.PerspectiveCamera(
    50,
    containerRef.value.clientWidth / containerRef.value.clientHeight,
    0.1,
    1000
  )
  camera.position.set(0, 0, 10)
  camera.lookAt(0, 0, 0)

  renderer = new THREE.WebGLRenderer({
    canvas: canvasRef.value,
    alpha: true,
    antialias: true
  })
  renderer.setSize(containerRef.value.clientWidth, containerRef.value.clientHeight)
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap

  // Add lights
  const ambientLight = new THREE.AmbientLight(0xffffff, 0.5)
  scene.add(ambientLight)

  const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8)
  directionalLight.position.set(5, 5, 5)
  directionalLight.castShadow = true
  scene.add(directionalLight)

  // Initialize simulation based on type
  switch (props.simulationType) {
    case 'wave':
      simulation = initWaveSimulation()
      break
    case 'gravity':
      simulation = initGravitySimulation()
      break
    case 'electric-field':
      simulation = initElectricFieldSimulation()
      break
    case 'magnetic-field':
      simulation = initMagneticFieldSimulation()
      break
    case 'projectile':
      simulation = initProjectileSimulation()
      break
    case 'pendulum':
      simulation = initPendulumSimulation()
      break
    case 'spring':
      simulation = initSpringSimulation()
      break
  }

  const animate = () => {
    animationId = requestAnimationFrame(animate)
    
    if (simulation && simulation.update) {
      simulation.update()
    }
    
    renderer.render(scene, camera)
  }
  animate()

  const handleResize = () => {
    if (!containerRef.value) return
    camera.aspect = containerRef.value.clientWidth / containerRef.value.clientHeight
    camera.updateProjectionMatrix()
    renderer.setSize(containerRef.value.clientWidth, containerRef.value.clientHeight)
  }
  window.addEventListener('resize', handleResize)

  return () => {
    window.removeEventListener('resize', handleResize)
    cancelAnimationFrame(animationId)
    renderer.dispose()
  }
}

// Wave Simulation
function initWaveSimulation() {
  const waveGeometry = new THREE.PlaneGeometry(10, 10, 50, 50)
  const waveMaterial = new THREE.MeshStandardMaterial({
    color: 0x00ffff,
    wireframe: false,
    side: THREE.DoubleSide
  })
  const wave = new THREE.Mesh(waveGeometry, waveMaterial)
  scene.add(wave)

  const positions = waveGeometry.attributes.position
  let time = 0

  return {
    update: () => {
      time += 0.05
      for (let i = 0; i < positions.count; i++) {
        const x = positions.getX(i)
        const y = positions.getY(i)
        positions.setZ(i, Math.sin(x * 2 + time) * 0.5 + Math.cos(y * 2 + time) * 0.3)
      }
      positions.needsUpdate = true
    }
  }
}

// Gravity Simulation
function initGravitySimulation() {
  const planetGeometry = new THREE.SphereGeometry(1, 32, 32)
  const planetMaterial = new THREE.MeshStandardMaterial({ color: 0x4a90e2 })
  const planet = new THREE.Mesh(planetGeometry, planetMaterial)
  planet.position.set(0, 0, 0)
  scene.add(planet)

  const orbitGeometry = new THREE.RingGeometry(2, 2.1, 64)
  const orbitMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, transparent: true, opacity: 0.3 })
  const orbit = new THREE.Mesh(orbitGeometry, orbitMaterial)
  orbit.rotation.x = -Math.PI / 2
  scene.add(orbit)

  const satelliteGeometry = new THREE.SphereGeometry(0.2, 16, 16)
  const satelliteMaterial = new THREE.MeshStandardMaterial({ color: 0xff6b6b })
  const satellite = new THREE.Mesh(satelliteGeometry, satelliteMaterial)
  scene.add(satellite)

  let angle = 0

  return {
    update: () => {
      angle += 0.02
      satellite.position.x = Math.cos(angle) * 2
      satellite.position.z = Math.sin(angle) * 2
      satellite.rotation.y += 0.05
    }
  }
}

// Electric Field Simulation
function initElectricFieldSimulation() {
  const positiveCharge = new THREE.Mesh(
    new THREE.SphereGeometry(0.3, 16, 16),
    new THREE.MeshStandardMaterial({ color: 0xff0000, emissive: 0xff0000, emissiveIntensity: 0.5 })
  )
  positiveCharge.position.set(-2, 0, 0)
  scene.add(positiveCharge)

  const negativeCharge = new THREE.Mesh(
    new THREE.SphereGeometry(0.3, 16, 16),
    new THREE.MeshStandardMaterial({ color: 0x0000ff, emissive: 0x0000ff, emissiveIntensity: 0.5 })
  )
  negativeCharge.position.set(2, 0, 0)
  scene.add(negativeCharge)

  const fieldLines: THREE.Line[] = []
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2
    const points: THREE.Vector3[] = []
    for (let r = 0.5; r < 4; r += 0.2) {
      const x = Math.cos(angle) * r
      const z = Math.sin(angle) * r
      points.push(new THREE.Vector3(x, 0, z))
    }
    const geometry = new THREE.BufferGeometry().setFromPoints(points)
    const material = new THREE.LineBasicMaterial({ color: 0xffff00, transparent: true, opacity: 0.6 })
    const line = new THREE.Line(geometry, material)
    scene.add(line)
    fieldLines.push(line)
  }

  return {
    update: () => {
      positiveCharge.rotation.y += 0.02
      negativeCharge.rotation.y -= 0.02
    }
  }
}

// Magnetic Field Simulation
function initMagneticFieldSimulation() {
  const magnetGeometry = new THREE.BoxGeometry(0.5, 2, 0.5)
  const northMaterial = new THREE.MeshStandardMaterial({ color: 0xff0000 })
  const southMaterial = new THREE.MeshStandardMaterial({ color: 0x0000ff })
  
  const north = new THREE.Mesh(magnetGeometry, northMaterial)
  north.position.set(0, 1, 0)
  scene.add(north)
  
  const south = new THREE.Mesh(magnetGeometry, southMaterial)
  south.position.set(0, -1, 0)
  scene.add(south)

  const fieldLines: THREE.Line[] = []
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2
    const points: THREE.Vector3[] = []
    for (let r = 1; r < 3; r += 0.1) {
      const x = Math.cos(angle) * r
      const z = Math.sin(angle) * r
      points.push(new THREE.Vector3(x, 0, z))
    }
    const geometry = new THREE.BufferGeometry().setFromPoints(points)
    const material = new THREE.LineBasicMaterial({ color: 0x00ffff, transparent: true, opacity: 0.5 })
    const line = new THREE.Line(geometry, material)
    scene.add(line)
    fieldLines.push(line)
  }

  return {
    update: () => {
      // Subtle rotation
    }
  }
}

// Projectile Motion Simulation
function initProjectileSimulation() {
  const groundGeometry = new THREE.PlaneGeometry(10, 2)
  const groundMaterial = new THREE.MeshStandardMaterial({ color: 0x4a4a4a })
  const ground = new THREE.Mesh(groundGeometry, groundMaterial)
  ground.rotation.x = -Math.PI / 2
  ground.position.y = -1
  scene.add(ground)

  const projectileGeometry = new THREE.SphereGeometry(0.1, 16, 16)
  const projectileMaterial = new THREE.MeshStandardMaterial({ color: 0xff6b6b, emissive: 0xff6b6b, emissiveIntensity: 0.5 })
  const projectile = new THREE.Mesh(projectileGeometry, projectileMaterial)
  scene.add(projectile)

  let time = 0
  let vx = 2
  let vy = 5
  let x = -4
  let y = -1

  return {
    update: () => {
      time += 0.016
      x = -4 + vx * time
      y = -1 + vy * time - 0.5 * 9.8 * time * time
      
      if (y < -1) {
        time = 0
        x = -4
        y = -1
      }
      
      projectile.position.set(x, y, 0)
    }
  }
}

// Pendulum Simulation
function initPendulumSimulation() {
  const pivotGeometry = new THREE.SphereGeometry(0.1, 16, 16)
  const pivotMaterial = new THREE.MeshStandardMaterial({ color: 0xffffff })
  const pivot = new THREE.Mesh(pivotGeometry, pivotMaterial)
  pivot.position.set(0, 3, 0)
  scene.add(pivot)

  const bobGeometry = new THREE.SphereGeometry(0.3, 16, 16)
  const bobMaterial = new THREE.MeshStandardMaterial({ color: 0x4a90e2 })
  const bob = new THREE.Mesh(bobGeometry, bobMaterial)
  scene.add(bob)

  const stringGeometry = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, 3, 0),
    new THREE.Vector3(0, 0, 0)
  ])
  const stringMaterial = new THREE.LineBasicMaterial({ color: 0xffffff })
  const string = new THREE.Line(stringGeometry, stringMaterial)
  scene.add(string)

  let angle = Math.PI / 4
  let angularVelocity = 0
  const length = 3
  const gravity = 9.8
  const damping = 0.995

  return {
    update: () => {
      const angularAcceleration = -(gravity / length) * Math.sin(angle)
      angularVelocity += angularAcceleration * 0.016
      angularVelocity *= damping
      angle += angularVelocity * 0.016

      const x = length * Math.sin(angle)
      const y = 3 - length * Math.cos(angle)

      bob.position.set(x, y, 0)
      stringGeometry.setFromPoints([
        new THREE.Vector3(0, 3, 0),
        new THREE.Vector3(x, y, 0)
      ])
      stringGeometry.attributes.position.needsUpdate = true
    }
  }
}

// Spring Simulation
function initSpringSimulation() {
  const anchorGeometry = new THREE.BoxGeometry(0.3, 0.3, 0.3)
  const anchorMaterial = new THREE.MeshStandardMaterial({ color: 0xffffff })
  const anchor = new THREE.Mesh(anchorGeometry, anchorMaterial)
  anchor.position.set(0, 2, 0)
  scene.add(anchor)

  const massGeometry = new THREE.BoxGeometry(0.5, 0.5, 0.5)
  const massMaterial = new THREE.MeshStandardMaterial({ color: 0x4a90e2 })
  const mass = new THREE.Mesh(massGeometry, massMaterial)
  scene.add(mass)

  const springGeometry = new THREE.BufferGeometry()
  const springMaterial = new THREE.LineBasicMaterial({ color: 0xffffff })
  const spring = new THREE.Line(springGeometry, springMaterial)
  scene.add(spring)

  let position = 0
  let velocity = 0
  const restLength = 2
  const k = 5 // spring constant
  const damping = 0.95

  return {
    update: () => {
      const force = -k * position
      velocity += force * 0.016
      velocity *= damping
      position += velocity * 0.016

      const y = 2 - restLength - position
      mass.position.set(0, y, 0)

      // Update spring visualization
      const points: THREE.Vector3[] = []
      const segments = 20
      for (let i = 0; i <= segments; i++) {
        const t = i / segments
        const x = Math.sin(t * Math.PI * 4) * 0.1
        const yPos = 2 - t * (2 - y)
        points.push(new THREE.Vector3(x, yPos, 0))
      }
      springGeometry.setFromPoints(points)
      springGeometry.attributes.position.needsUpdate = true
    }
  }
}

onMounted(() => {
  const cleanup = init()
  onUnmounted(() => {
    if (cleanup) cleanup()
  })
})

watch(() => props.simulationType, () => {
  // Reinitialize on type change
  if (containerRef.value && canvasRef.value) {
    const cleanup = init()
    onUnmounted(() => {
      if (cleanup) cleanup()
    })
  }
})
</script>

