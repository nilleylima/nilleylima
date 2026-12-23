import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { CSS2DObject, CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js'
import { catalogById, KIND_LABEL } from '../catalog'
import {
  RACK_BOTTOM,
  RACK_DEPTH,
  RACK_UNITS,
  RACK_WIDTH,
  U_METERS,
  uCenterY,
} from '../layout'
import type { Cable, Device, LabelMode, PortRef, RackProject, ToolMode, ViewId } from '../types'

export interface SceneHandlers {
  onDevice: (deviceId: string) => void
  onPort: (port: PortRef) => void
  onEmpty: () => void
}

export interface SceneState {
  project: RackProject
  selectedDeviceId: string | null
  selectedCableId: string | null
  draftPort: PortRef | null
  labelMode: LabelMode
  tool: ToolMode
  showLabels: boolean
  showCables: boolean
}

const VIEWS: Record<ViewId, { position: THREE.Vector3; target: THREE.Vector3 }> = {
  iso: { position: new THREE.Vector3(1.55, 1.72, 1.85), target: new THREE.Vector3(0.05, 1.35, 0) },
  front: { position: new THREE.Vector3(0.08, 1.32, 2.95), target: new THREE.Vector3(0.08, 1.28, 0) },
  rear: { position: new THREE.Vector3(-0.08, 1.32, -2.95), target: new THREE.Vector3(-0.08, 1.28, 0) },
  side: { position: new THREE.Vector3(2.45, 1.4, 0.15), target: new THREE.Vector3(0.15, 1.3, 0) },
  top: { position: new THREE.Vector3(0.01, 3.6, 0.2), target: new THREE.Vector3(0, 1.2, 0) },
  room: { position: new THREE.Vector3(3.4, 2.15, 3.6), target: new THREE.Vector3(0, 1.2, 0) },
}

export class RackScene {
  private readonly container: HTMLElement
  private readonly handlers: SceneHandlers
  private readonly renderer: THREE.WebGLRenderer
  private readonly labelRenderer: CSS2DRenderer
  private readonly scene = new THREE.Scene()
  private readonly camera: THREE.PerspectiveCamera
  private readonly controls: OrbitControls
  private readonly rackGroup = new THREE.Group()
  private readonly raycaster = new THREE.Raycaster()
  private readonly pointer = new THREE.Vector2()
  private readonly pickables: THREE.Object3D[] = []
  private frame = 0
  private disposed = false
  private resizeObserver: ResizeObserver | null = null
  private pointerDown: { x: number; y: number } | null = null
  private state: SceneState | null = null

  constructor(container: HTMLElement, handlers: SceneHandlers) {
    this.container = container
    this.handlers = handlers
    this.scene.background = new THREE.Color('#101826')
    this.camera = new THREE.PerspectiveCamera(42, 1, 0.05, 40)
    this.renderer = new THREE.WebGLRenderer({ antialias: true })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.labelRenderer = new CSS2DRenderer()
    this.labelRenderer.domElement.className = 'label-layer'
    this.controls = new OrbitControls(this.camera, this.renderer.domElement)
    this.controls.enableDamping = true
    this.controls.maxPolarAngle = Math.PI * 0.49
    this.controls.minDistance = 0.8
    this.controls.maxDistance = 8

    container.appendChild(this.renderer.domElement)
    container.appendChild(this.labelRenderer.domElement)
    this.buildRoom()
    this.scene.add(this.rackGroup)
    this.setView('iso')
    this.resize()

    this.renderer.domElement.addEventListener('pointerdown', this.onPointerDown)
    this.renderer.domElement.addEventListener('pointerup', this.onPointerUp)
    window.addEventListener('resize', this.resize)
    this.resizeObserver = new ResizeObserver(this.resize)
    this.resizeObserver.observe(container)
    this.loop()
  }

  setView(view: ViewId): void {
    const preset = VIEWS[view]
    this.camera.position.copy(preset.position)
    this.controls.target.copy(preset.target)
    this.controls.update()
  }

  sync(state: SceneState): void {
    this.state = state
    this.rebuild(state)
  }

  dispose(): void {
    if (this.disposed) return
    this.disposed = true
    cancelAnimationFrame(this.frame)
    window.removeEventListener('resize', this.resize)
    this.resizeObserver?.disconnect()
    this.renderer.domElement.removeEventListener('pointerdown', this.onPointerDown)
    this.renderer.domElement.removeEventListener('pointerup', this.onPointerUp)
    this.controls.dispose()
    this.clearGroup(this.rackGroup)
    this.renderer.dispose()
    this.renderer.domElement.remove()
    this.labelRenderer.domElement.remove()
  }

  private readonly resize = (): void => {
    const width = this.container.clientWidth || 1
    const height = this.container.clientHeight || 1
    this.camera.aspect = width / height
    this.camera.updateProjectionMatrix()
    this.renderer.setSize(width, height)
    this.labelRenderer.setSize(width, height)
  }

  private readonly loop = (): void => {
    if (this.disposed) return
    this.controls.update()
    this.renderer.render(this.scene, this.camera)
    this.labelRenderer.render(this.scene, this.camera)
    this.frame = requestAnimationFrame(this.loop)
  }

  private readonly onPointerDown = (event: PointerEvent): void => {
    this.pointerDown = { x: event.clientX, y: event.clientY }
  }

  private readonly onPointerUp = (event: PointerEvent): void => {
    if (!this.pointerDown || !this.state) return
    const moved = Math.hypot(event.clientX - this.pointerDown.x, event.clientY - this.pointerDown.y)
    this.pointerDown = null
    if (moved > 5) return
    const rect = this.renderer.domElement.getBoundingClientRect()
    this.pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1
    this.pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1
    this.raycaster.setFromCamera(this.pointer, this.camera)
    const hit = this.raycaster.intersectObjects(this.pickables, false)[0]
    if (!hit) {
      this.handlers.onEmpty()
      return
    }
    const port = hit.object.userData.port as PortRef | undefined
    const deviceId = hit.object.userData.deviceId as string | undefined
    if (port && this.state.tool === 'cable') {
      this.handlers.onPort(port)
      return
    }
    if (deviceId) this.handlers.onDevice(deviceId)
  }

  private buildRoom(): void {
    const hemi = new THREE.HemisphereLight('#dbeafe', '#1f2937', 0.85)
    const key = new THREE.DirectionalLight('#ffffff', 1.15)
    key.position.set(2.4, 4.2, 2.8)
    const fill = new THREE.DirectionalLight('#93c5fd', 0.35)
    fill.position.set(-2.5, 2.2, -1.5)
    const rearFill = new THREE.DirectionalLight('#e2e8f0', 0.8)
    rearFill.position.set(0.4, 2.1, -3.2)
    this.scene.add(hemi, key, fill, rearFill)

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(8, 7),
      new THREE.MeshStandardMaterial({ color: '#d5dbe3', roughness: 0.92 }),
    )
    floor.rotation.x = -Math.PI / 2
    this.scene.add(floor)

    const grid = new THREE.GridHelper(8, 16, '#94a3b8', '#cbd5e1')
    grid.position.y = 0.002
    this.scene.add(grid)

    const wallMat = new THREE.MeshStandardMaterial({ color: '#e8edf2', roughness: 0.95 })
    const back = new THREE.Mesh(new THREE.PlaneGeometry(8, 3.1), wallMat)
    back.position.set(0, 1.55, -3.2)
    const left = new THREE.Mesh(new THREE.PlaneGeometry(7, 3.1), wallMat)
    left.rotation.y = Math.PI / 2
    left.position.set(-3.6, 1.55, 0)
    this.scene.add(back, left)

    const ceiling = new THREE.Mesh(
      new THREE.PlaneGeometry(8, 7),
      new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 1 }),
    )
    ceiling.rotation.x = Math.PI / 2
    ceiling.position.y = 3.05
    this.scene.add(ceiling)

    const lightMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', emissive: '#f8fafc', emissiveIntensity: 0.8 })
    for (const x of [-1.4, 1.2]) {
      const panel = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.04, 0.28), lightMat)
      panel.position.set(x, 3.0, 0.4)
      this.scene.add(panel)
    }

    const tray = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 0.04, 0.22),
      new THREE.MeshStandardMaterial({ color: '#64748b', metalness: 0.4, roughness: 0.4 }),
    )
    tray.position.set(1.5, 2.55, 0.15)
    this.scene.add(tray)
  }

  private rebuild(state: SceneState): void {
    this.clearGroup(this.rackGroup)
    this.pickables.length = 0
    this.buildRackFrame()

    const pduIndex = { value: 0 }
    for (const device of state.project.devices) {
      const catalog = catalogById(device.catalogId)
      if (catalog.kind === 'pdu') {
        this.buildPdu(device, pduIndex.value, state)
        pduIndex.value += 1
      } else {
        this.buildDevice(device, state)
      }
    }
    if (state.showLabels) this.buildLabels(state)

    if (state.showCables) {
      state.project.cables.forEach((cable, index) => this.buildCable(cable, index, state))
    }
  }

  private buildRackFrame(): void {
    const height = RACK_UNITS * U_METERS
    const postMat = new THREE.MeshStandardMaterial({ color: '#0b0f14', metalness: 0.55, roughness: 0.35 })
    const railMat = new THREE.MeshStandardMaterial({ color: '#111827', metalness: 0.4, roughness: 0.45 })
    const posts: Array<[number, number]> = [
      [-RACK_WIDTH / 2, -RACK_DEPTH / 2],
      [RACK_WIDTH / 2, -RACK_DEPTH / 2],
      [-RACK_WIDTH / 2, RACK_DEPTH / 2],
      [RACK_WIDTH / 2, RACK_DEPTH / 2],
    ]
    for (const [x, z] of posts) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.03, height + 0.08, 0.03), postMat)
      post.position.set(x, RACK_BOTTOM + height / 2, z)
      this.rackGroup.add(post)
    }
    const top = new THREE.Mesh(new THREE.BoxGeometry(RACK_WIDTH, 0.03, RACK_DEPTH), postMat)
    top.position.set(0, RACK_BOTTOM + height + 0.03, 0)
    const base = new THREE.Mesh(new THREE.BoxGeometry(RACK_WIDTH + 0.04, 0.06, RACK_DEPTH + 0.04), postMat)
    base.position.set(0, 0.03, 0)
    this.rackGroup.add(top, base)

    for (const z of [RACK_DEPTH / 2 - 0.04, -RACK_DEPTH / 2 + 0.04]) {
      for (const x of [-0.24, 0.24]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.015, height, 0.02), railMat)
        rail.position.set(x, RACK_BOTTOM + height / 2, z)
        this.rackGroup.add(rail)
      }
    }

    const tickMat = new THREE.MeshBasicMaterial({ color: '#334155' })
    for (let unit = 1; unit <= RACK_UNITS; unit += 1) {
      const tick = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.002, 0.01), tickMat)
      tick.position.set(-0.255, RACK_BOTTOM + (unit - 0.5) * U_METERS, RACK_DEPTH / 2 - 0.03)
      this.rackGroup.add(tick)
    }

    const manager = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, height, 0.08),
      new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.5 }),
    )
    manager.position.set(RACK_WIDTH / 2 + 0.08, RACK_BOTTOM + height / 2, 0.28)
    this.rackGroup.add(manager)
  }

  private buildDevice(device: Device, state: SceneState): void {
    const catalog = catalogById(device.catalogId)
    const height = catalog.uHeight * U_METERS - 0.004
    const selected = state.selectedDeviceId === device.id
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, height, catalog.depth),
      new THREE.MeshStandardMaterial({
        color: catalog.color,
        roughness: 0.45,
        metalness: 0.2,
        emissive: selected ? '#1d4ed8' : '#000000',
        emissiveIntensity: selected ? 0.25 : 0,
      }),
    )
    body.position.set(0, uCenterY(device.uStart, catalog.uHeight), 0.02)
    body.userData.deviceId = device.id
    this.rackGroup.add(body)
    this.pickables.push(body)

    const faceZ = catalog.portFace === 'front' ? catalog.depth / 2 + 0.024 : -catalog.depth / 2 + 0.016
    const plate = new THREE.Mesh(
      new THREE.BoxGeometry(0.44, Math.max(height - 0.006, 0.02), 0.008),
      new THREE.MeshStandardMaterial({ color: catalog.accent, roughness: 0.4 }),
    )
    plate.position.set(0, body.position.y, faceZ)
    plate.userData.deviceId = device.id
    this.rackGroup.add(plate)
    this.pickables.push(plate)

    if (catalog.kind === 'organizer') {
      for (let slot = 0; slot < 8; slot += 1) {
        const finger = new THREE.Mesh(
          new THREE.BoxGeometry(0.012, height * 0.55, 0.03),
          new THREE.MeshStandardMaterial({ color: '#64748b' }),
        )
        finger.position.set(-0.18 + slot * 0.05, body.position.y, faceZ + 0.02)
        this.rackGroup.add(finger)
      }
      return
    }

    for (let port = 1; port <= catalog.ports; port += 1) {
      const position = this.portPosition(device, port)
      const used = state.project.cables.some(
        (cable) =>
          (cable.fromDeviceId === device.id && cable.fromPort === port) ||
          (cable.toDeviceId === device.id && cable.toPort === port),
      )
      const draft = state.draftPort?.deviceId === device.id && state.draftPort.port === port
      const jack = new THREE.Mesh(
        new THREE.BoxGeometry(0.03, 0.016, 0.02),
        new THREE.MeshStandardMaterial({
          color: draft ? '#f59e0b' : used ? '#4ade80' : '#f8fafc',
          emissive: draft ? '#f59e0b' : used ? '#166534' : '#000000',
          emissiveIntensity: draft ? 0.6 : used ? 0.25 : 0,
        }),
      )
      jack.position.copy(position)
      jack.userData.deviceId = device.id
      jack.userData.port = { deviceId: device.id, port }
      this.rackGroup.add(jack)
      this.pickables.push(jack)
    }
  }

  private buildPdu(device: Device, index: number, state: SceneState): void {
    const height = RACK_UNITS * U_METERS - 0.1
    const x = index === 0 ? -0.2 : 0.2
    const selected = state.selectedDeviceId === device.id
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, height, 0.06),
      new THREE.MeshStandardMaterial({
        color: '#111827',
        emissive: selected ? '#1d4ed8' : '#000000',
        emissiveIntensity: selected ? 0.3 : 0,
      }),
    )
    body.position.set(x, RACK_BOTTOM + height / 2 + 0.04, -RACK_DEPTH / 2 + 0.08)
    body.userData.deviceId = device.id
    this.rackGroup.add(body)
    this.pickables.push(body)

    const catalog = catalogById(device.catalogId)
    for (let port = 1; port <= catalog.ports; port += 1) {
      const position = this.portPosition(device, port)
      const jack = new THREE.Mesh(
        new THREE.BoxGeometry(0.018, 0.018, 0.012),
        new THREE.MeshStandardMaterial({ color: '#facc15' }),
      )
      jack.position.copy(position)
      jack.userData.deviceId = device.id
      jack.userData.port = { deviceId: device.id, port }
      this.rackGroup.add(jack)
      this.pickables.push(jack)
    }
  }

  private buildLabels(state: SceneState): void {
    const placed = state.project.devices
      .map((device) => {
        const catalog = catalogById(device.catalogId)
        const naturalY = catalog.kind === 'pdu' ? (device.name.endsWith('B') ? 1.55 : 1.85) : uCenterY(device.uStart, catalog.uHeight)
        return { device, catalog, naturalY }
      })
      .sort((a, b) => b.naturalY - a.naturalY)

    let cursor = Number.POSITIVE_INFINITY
    for (const item of placed) {
      const y = Math.min(item.naturalY, cursor - 0.1)
      cursor = y
      this.buildLabel(item.device, item.catalog.kind, item.naturalY, y, state)
    }
  }

  private buildLabel(device: Device, kind: string, anchorY: number, labelY: number, state: SceneState): void {
    const catalog = catalogById(device.catalogId)
    const element = document.createElement('button')
    element.type = 'button'
    element.className = state.selectedDeviceId === device.id ? 'rack-label selected' : 'rack-label'
    element.dataset.testid = `label-${device.id}`
    const unit = catalog.uHeight > 0 ? `${device.uStart + catalog.uHeight - 1}U` : 'traseira'
    if (state.labelMode === 'name') element.textContent = `${device.name} · ${unit}`
    else if (state.labelMode === 'device') element.textContent = `${KIND_LABEL[catalog.kind]} · ${unit}`
    else element.textContent = `${device.name} · ${catalog.model}`
    element.addEventListener('click', (event) => {
      event.stopPropagation()
      this.handlers.onDevice(device.id)
    })
    const label = new CSS2DObject(element)
    const rear = catalog.portFace === 'rear' || kind === 'pdu'
    const x = rear ? 0.62 : -0.64
    label.position.set(x, labelY, rear ? -0.25 : 0.42)
    this.rackGroup.add(label)

    const points = [
      new THREE.Vector3(x + (rear ? -0.1 : 0.1), labelY, label.position.z),
      new THREE.Vector3(rear ? 0.22 : -0.24, anchorY, rear ? -0.2 : 0.3),
    ]
    const line = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(points),
      new THREE.LineBasicMaterial({ color: '#93c5fd' }),
    )
    this.rackGroup.add(line)
  }

  private buildCable(cable: Cable, index: number, state: SceneState): void {
    const fromDevice = state.project.devices.find((device) => device.id === cable.fromDeviceId)
    const toDevice = state.project.devices.find((device) => device.id === cable.toDeviceId)
    if (!fromDevice || !toDevice) return
    const from = this.portPosition(fromDevice, cable.fromPort)
    const to = this.portPosition(toDevice, cable.toPort)
    const fromFace = catalogById(fromDevice.catalogId).portFace
    const toFace = catalogById(toDevice.catalogId).portFace
    const lane = index % 10
    const points = this.route(from, to, fromFace, toFace, lane)
    const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal')
    const selected = state.selectedCableId === cable.id
    const tube = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 48, selected ? 0.009 : 0.006, 8, false),
      new THREE.MeshStandardMaterial({
        color: cable.color,
        roughness: 0.35,
        emissive: selected ? cable.color : '#000000',
        emissiveIntensity: selected ? 0.35 : 0,
      }),
    )
    this.rackGroup.add(tube)
  }

  private route(
    from: THREE.Vector3,
    to: THREE.Vector3,
    fromFace: 'front' | 'rear',
    toFace: 'front' | 'rear',
    lane: number,
  ): THREE.Vector3[] {
    const laneX = RACK_WIDTH / 2 + 0.1 + lane * 0.014
    const fromOut = fromFace === 'front' ? from.z + 0.05 : from.z - 0.04
    const toOut = toFace === 'front' ? to.z + 0.05 : to.z - 0.04
    const sideZ = 0.36
    return [
      from.clone(),
      new THREE.Vector3(from.x, from.y, fromOut),
      new THREE.Vector3(laneX, from.y, fromOut),
      new THREE.Vector3(laneX, from.y, sideZ),
      new THREE.Vector3(laneX, to.y, sideZ),
      new THREE.Vector3(laneX, to.y, toOut),
      new THREE.Vector3(to.x, to.y, toOut),
      to.clone(),
    ]
  }

  private portPosition(device: Device, port: number): THREE.Vector3 {
    const catalog = catalogById(device.catalogId)
    if (catalog.kind === 'pdu') {
      const index = device.name.endsWith('B') ? 1 : 0
      const x = index === 0 ? -0.2 : 0.2
      const y = RACK_BOTTOM + 0.25 + (port - 1) * 0.16
      return new THREE.Vector3(x, y, -RACK_DEPTH / 2 + 0.12)
    }
    const cols = Math.min(Math.max(catalog.ports, 1), catalog.ports > 12 ? 12 : catalog.ports)
    const col = (port - 1) % cols
    const row = Math.floor((port - 1) / cols)
    const span = 0.4
    const x = catalog.ports === 0 ? 0 : -span / 2 + ((col + 0.5) * span) / cols
    const rows = Math.ceil(catalog.ports / cols)
    const yBase = uCenterY(device.uStart, catalog.uHeight)
    const y = rows > 1 ? yBase + (row === 0 ? 0.007 : -0.007) : yBase
    const zSign = catalog.portFace === 'front' ? 1 : -1
    const z = 0.02 + zSign * (catalog.depth / 2 + 0.03)
    return new THREE.Vector3(x, y, z)
  }

  private clearGroup(group: THREE.Group): void {
    const doomed = [...group.children]
    for (const child of doomed) {
      group.remove(child)
      child.traverse((object) => {
        const mesh = object as THREE.Mesh
        if (mesh.geometry) mesh.geometry.dispose()
        const material = mesh.material
        if (Array.isArray(material)) material.forEach((item) => item.dispose())
        else if (material) material.dispose()
        const label = object as CSS2DObject
        if (label.element) label.element.remove()
      })
    }
  }
}
