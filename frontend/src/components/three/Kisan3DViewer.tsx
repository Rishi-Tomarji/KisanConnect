import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'

export type ViewerSceneMode = 'vehicle' | 'journey' | 'warehouse'

interface Kisan3DViewerProps {
  initialMode?: ViewerSceneMode
  vehicleLabel?: string
  capacityKg?: number
  loadKg?: number
}

export default function Kisan3DViewer({
  initialMode = 'vehicle',
  vehicleLabel = 'Mini Truck / Tractor Trolley',
  capacityKg = 1500,
  loadKg = 850,
}: Kisan3DViewerProps) {
  const mountRef = useRef<HTMLDivElement | null>(null)
  const [mode, setMode] = useState<ViewerSceneMode>(initialMode)
  const [fallbackReason, setFallbackReason] = useState<string | null>(() => {
    if (typeof window === 'undefined') return 'SSR'
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      return 'Reduced motion preference detected — showing lightweight static diagram.'
    }
    return null
  })

  const fillPct = Math.min(100, Math.max(8, Math.round((loadKg / Math.max(1, capacityKg)) * 100)))

  useEffect(() => {
    if (fallbackReason) return
    const container = mountRef.current
    if (!container) return

    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' })
    } catch {
      setFallbackReason('WebGL unavailable on this device — showing static fallback.')
      return
    }

    const width = container.clientWidth || 480
    const height = 270
    renderer.setSize(width, height)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75))
    container.innerHTML = ''
    container.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100)
    camera.position.set(4.2, 2.8, 5.2)
    camera.lookAt(0, 0.4, 0)

    const ambient = new THREE.AmbientLight(0xffffff, 0.85)
    scene.add(ambient)
    const dirLight = new THREE.DirectionalLight(0xffffff, 0.9)
    dirLight.position.set(4, 7, 5)
    scene.add(dirLight)

    const rootGroup = new THREE.Group()
    scene.add(rootGroup)

    // Ground disc
    const ground = new THREE.Mesh(
      new THREE.CylinderGeometry(3.2, 3.2, 0.08, 32),
      new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.9 })
    )
    ground.position.y = -0.1
    rootGroup.add(ground)

    if (mode === 'vehicle') {
      // Chassis / Cabin + Cargo Bay + Load Bar
      const cab = new THREE.Mesh(
        new THREE.BoxGeometry(1.0, 1.0, 1.2),
        new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.5 })
      )
      cab.position.set(-1.1, 0.65, 0)
      rootGroup.add(cab)

      const bed = new THREE.Mesh(
        new THREE.BoxGeometry(2.1, 0.9, 1.3),
        new THREE.MeshStandardMaterial({ color: 0xe7e5e4, wireframe: true })
      )
      bed.position.set(0.55, 0.6, 0)
      rootGroup.add(bed)

      const loadHeight = Math.max(0.15, (fillPct / 100) * 0.82)
      const cargo = new THREE.Mesh(
        new THREE.BoxGeometry(1.95, loadHeight, 1.18),
        new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.6 })
      )
      cargo.position.set(0.55, 0.15 + loadHeight / 2, 0)
      rootGroup.add(cargo)

      const wheelGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.18, 16)
      wheelGeo.rotateX(Math.PI / 2)
      const wheelMat = new THREE.MeshStandardMaterial({ color: 0x1c1917 })
      for (const [wx, wz] of [
        [-1.1, 0.65],
        [-1.1, -0.65],
        [1.1, 0.65],
        [1.1, -0.65],
      ]) {
        const w = new THREE.Mesh(wheelGeo, wheelMat)
        w.position.set(wx, 0.2, wz)
        rootGroup.add(w)
      }
    } else if (mode === 'journey') {
      // 4 Stages: Farm -> Collection -> Transport -> Mandi
      const stageColors = [0x22c55e, 0x84cc16, 0xf59e0b, 0x0284c7]
      const xs = [-2.1, -0.7, 0.7, 2.1]
      xs.forEach((x, idx) => {
        const pillar = new THREE.Mesh(
          new THREE.BoxGeometry(0.7, 0.5 + idx * 0.22, 0.7),
          new THREE.MeshStandardMaterial({ color: stageColors[idx], roughness: 0.45 })
        )
        pillar.position.set(x, (0.5 + idx * 0.22) / 2, 0)
        rootGroup.add(pillar)
      })
      const road = new THREE.Mesh(
        new THREE.BoxGeometry(4.8, 0.06, 0.3),
        new THREE.MeshStandardMaterial({ color: 0x57534e })
      )
      road.position.set(0, 0.03, 0.6)
      rootGroup.add(road)
    } else {
      // 3D Warehouse Storage Bays
      for (let i = 0; i < 4; i++) {
        const occupied = i < 3
        const bay = new THREE.Mesh(
          new THREE.BoxGeometry(0.85, occupied ? 1.15 : 0.35, 1.3),
          new THREE.MeshStandardMaterial({ color: occupied ? 0x0ea5e9 : 0xd6d3d1, roughness: 0.5 })
        )
        bay.position.set(-1.5 + i * 1.0, (occupied ? 1.15 : 0.35) / 2, 0)
        rootGroup.add(bay)
      }
    }

    let isDragging = false
    let prevX = 0
    const onPointerDown = (e: PointerEvent) => {
      isDragging = true
      prevX = e.clientX
    }
    const onPointerMove = (e: PointerEvent) => {
      if (!isDragging) return
      rootGroup.rotation.y += (e.clientX - prevX) * 0.01
      prevX = e.clientX
    }
    const onPointerUp = () => {
      isDragging = false
    }

    const dom = renderer.domElement
    dom.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', onPointerUp)

    let animId = 0
    const animate = () => {
      animId = window.requestAnimationFrame(animate)
      if (!isDragging) rootGroup.rotation.y += 0.004
      renderer.render(scene, camera)
    }
    animate()

    return () => {
      window.cancelAnimationFrame(animId)
      dom.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerup', onPointerUp)
      renderer.dispose()
    }
  }, [fallbackReason, fillPct, mode])

  return (
    <div className="card p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-bold text-stone-900 dark:text-stone-100">
            Interactive 3D Visualizer ({mode === 'vehicle' ? vehicleLabel : mode === 'journey' ? 'Farm → Mandi' : 'Warehouse Bays'})
          </p>
          <p className="text-[11px] text-stone-500">Drag to rotate · Lightweight WebGL</p>
        </div>
        <div className="flex gap-1.5">
          {(['vehicle', 'journey', 'warehouse'] as ViewerSceneMode[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold capitalize ${
                mode === m
                  ? 'bg-primary-700 text-white'
                  : 'bg-stone-100 text-stone-700 dark:bg-stone-800 dark:text-stone-300'
              }`}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      {fallbackReason ? (
        <div className="rounded-xl bg-stone-50 dark:bg-stone-900/50 p-6 text-center space-y-2">
          <p className="text-xs text-stone-600 dark:text-stone-400">{fallbackReason}</p>
          <p className="text-sm font-bold text-stone-900 dark:text-stone-100">
            {vehicleLabel} · Load {loadKg} kg / {capacityKg} kg ({fillPct}%)
          </p>
        </div>
      ) : (
        <div ref={mountRef} className="w-full h-[270px] rounded-xl overflow-hidden bg-gradient-to-b from-stone-100 to-emerald-50 dark:from-stone-900 dark:to-emerald-950/30 cursor-grab active:cursor-grabbing" />
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-600 dark:text-stone-400">
        {mode === 'vehicle' && (
          <span>Load Fill: <strong>{loadKg} kg / {capacityKg} kg ({fillPct}%)</strong></span>
        )}
        {mode === 'journey' && (
          <span>Flow: <strong>Farmer → Collection Centre → GaadiConnect → Mandi / Buyer</strong></span>
        )}
        {mode === 'warehouse' && (
          <span>Storage Occupancy: <strong>3 of 4 Cold/Grain Bays Active (75%)</strong></span>
        )}
      </div>
    </div>
  )
}
