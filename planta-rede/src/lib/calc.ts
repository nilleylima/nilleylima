import {
  CABLE_BOX_M,
  CABLE_LIMIT_M,
  DEFAULT_PRICES,
  RISER_PER_FLOOR_M,
  isPoe,
} from '../data/defaults'
import type {
  BomLine,
  CableRun,
  Floor,
  FloorItem,
  PointKind,
  PortAssignment,
  PriceTable,
  Project,
  Vec,
} from '../types'
import { dist, polylineLength, routeViaTrays } from './geometry'

export interface ProjectTotals {
  points: number
  ports: number
  dataPorts: number
  poePorts: number
  cameras: number
  accessPoints: number
  racks: number
  cableM: number
  cableWithWasteM: number
  boxes: number
  longestM: number
  overLimit: number
  trayM: number
  runs: CableRun[]
  switchesData: number
  switchesPoe: number
  patchPanels: number
  nvrChannels: number
}

function floorRack(floor: Floor): FloorItem | undefined {
  return floor.items.find((item) => item.kind === 'rack')
}

function mainRack(project: Project): { floor: Floor; rack: FloorItem } | null {
  const main = project.floors.find((floor) => floor.id === project.mainFloorId) ?? project.floors[0]
  if (!main) return null
  const rack = floorRack(main)
  if (!rack) return null
  return { floor: main, rack }
}

function scaleOf(floor: Floor): number {
  return floor.metersPerPixel && floor.metersPerPixel > 0 ? floor.metersPerPixel : 0
}

function anchorFor(floor: Floor, rack: FloorItem | undefined): Vec | null {
  if (rack) return { x: rack.x, y: rack.y }
  if (floor.riser) return floor.riser
  return null
}

export function cableRuns(project: Project): CableRun[] {
  const hub = mainRack(project)
  const runs: CableRun[] = []
  for (const floor of project.floors) {
    const scale = scaleOf(floor)
    if (!scale) continue
    const localRack = floorRack(floor)
    const anchor = anchorFor(floor, localRack) ?? (hub ? { x: hub.rack.x, y: hub.rack.y } : null)
    if (!anchor) continue
    const riserM =
      hub && floor.id !== hub.floor.id ? Math.abs(floor.level - hub.floor.level) * RISER_PER_FLOOR_M : 0
    for (const item of floor.items) {
      if (item.kind === 'rack') continue
      const route = routeViaTrays({ x: item.x, y: item.y }, anchor, floor.trays)
      const horizontal = route.pixels * scale
      const meters = horizontal + project.verticalDropM + project.patchSlackM + riserM
      runs.push({
        itemId: item.id,
        floorId: floor.id,
        label: item.label,
        kind: item.kind,
        meters,
        path: route.points,
        overLimit: horizontal + project.verticalDropM + riserM > CABLE_LIMIT_M,
      })
    }
  }
  return runs
}

export function summarize(project: Project): ProjectTotals {
  const runs = cableRuns(project)
  let points = 0
  let ports = 0
  let dataPorts = 0
  let poePorts = 0
  let cameras = 0
  let accessPoints = 0
  let racks = 0
  let trayM = 0

  for (const floor of project.floors) {
    const scale = scaleOf(floor)
    for (const tray of floor.trays) {
      if (scale) trayM += polylineLength(tray.points) * scale
    }
    for (const item of floor.items) {
      if (item.kind === 'rack') {
        racks += 1
        continue
      }
      points += 1
      ports += item.ports
      if (isPoe(item.kind)) poePorts += Math.max(1, item.ports)
      else dataPorts += item.ports
      if (item.kind === 'camera') cameras += 1
      if (item.kind === 'ap') accessPoints += 1
    }
  }

  const cableM = runs.reduce((sum, run) => sum + run.meters, 0)
  const cableWithWasteM = cableM * (1 + project.wasteFactor)
  const longestM = runs.reduce((max, run) => Math.max(max, run.meters), 0)
  const switchesData = dataPorts === 0 ? 0 : Math.ceil(dataPorts / 24)
  const switchesPoe = poePorts === 0 ? 0 : Math.ceil(poePorts / 16)
  const patchPanels = ports === 0 ? 0 : Math.ceil(ports / 24)

  return {
    points,
    ports,
    dataPorts,
    poePorts,
    cameras,
    accessPoints,
    racks,
    cableM,
    cableWithWasteM,
    boxes: cableWithWasteM === 0 ? 0 : Math.ceil(cableWithWasteM / CABLE_BOX_M),
    longestM,
    overLimit: runs.filter((run) => run.overLimit).length,
    trayM,
    runs,
    switchesData,
    switchesPoe,
    patchPanels,
    nvrChannels: cameras === 0 ? 0 : cameras <= 4 ? 4 : cameras <= 8 ? 8 : 16,
  }
}

function priceOf(prices: PriceTable, key: keyof PriceTable): number {
  return prices[key] ?? DEFAULT_PRICES[key]
}

export function billOfMaterials(project: Project, totals = summarize(project)): BomLine[] {
  const prices = project.prices
  const lines: BomLine[] = []
  const push = (
    id: string,
    category: string,
    description: string,
    unit: string,
    qty: number,
    unitPrice: number,
  ) => {
    if (qty <= 0) return
    lines.push({ id, category, description, unit, qty, unitPrice })
  }

  const cableName = `${project.cableCategory} ${project.pathway}`
  push('cable', 'Cabeamento', `Cabo ${cableName}`, 'm', round1(totals.cableWithWasteM), priceOf(prices, 'cablePerM'))
  push('boxes', 'Cabeamento', 'Caixas de 305 m (referência de compra)', 'cx', totals.boxes, 0)
  push('keystone', 'Cabeamento', 'Conector keystone', 'un', totals.ports, priceOf(prices, 'keystone'))
  push('patch', 'Cabeamento', 'Patch cord 1,5 m', 'un', totals.ports, priceOf(prices, 'patchCord'))
  push('rj', 'Cabeamento', 'Conector RJ45 de obra', 'un', totals.points, priceOf(prices, 'connector'))
  push('panel', 'Rack', 'Patch panel 24 portas', 'un', totals.patchPanels, priceOf(prices, 'patchPanel24'))
  push('sw', 'Rack', 'Switch 24 portas', 'un', totals.switchesData, priceOf(prices, 'switch24'))
  push('poe', 'Rack', 'Switch PoE 16 portas', 'un', totals.switchesPoe, priceOf(prices, 'switchPoe16'))
  push('rack', 'Rack', 'Rack de parede 12U', 'un', Math.max(totals.racks, totals.points > 0 ? 1 : 0), priceOf(prices, 'rack12u'))
  push('ups', 'Rack', 'Nobreak 1500 VA', 'un', totals.points > 0 ? 1 : 0, priceOf(prices, 'nobreak'))
  push('ap', 'Wi-Fi', 'Access point', 'un', totals.accessPoints, priceOf(prices, 'accessPoint'))
  push('cam', 'CFTV', 'Câmera IP', 'un', totals.cameras, priceOf(prices, 'camera'))
  push(
    'nvr',
    'CFTV',
    `Gravador NVR ${totals.nvrChannels || 0} canais`,
    'un',
    totals.cameras > 0 ? 1 : 0,
    priceOf(prices, 'nvr'),
  )
  push('tray', 'Infraestrutura', 'Eletrocalha', 'm', round1(totals.trayM), priceOf(prices, 'trayPerM'))
  return lines
}

export interface Budget {
  materials: number
  labor: number
  cost: number
  markupValue: number
  taxedBase: number
  taxValue: number
  sale: number
  marginPct: number
}

export function budgetOf(project: Project, lines = billOfMaterials(project)): Budget {
  const totals = summarize(project)
  const materials = lines.reduce((sum, line) => sum + line.qty * line.unitPrice, 0)
  const labor =
    totals.points * project.laborPerPoint +
    Math.max(totals.racks, totals.points > 0 ? 1 : 0) * project.laborPerRack +
    project.travel
  const cost = materials + labor
  const markupValue = cost * (project.markupPct / 100)
  const taxedBase = cost + markupValue
  const taxValue = taxedBase * (project.taxPct / 100)
  const sale = taxedBase + taxValue
  const marginPct = taxedBase === 0 ? 0 : ((taxedBase - cost) / taxedBase) * 100
  return { materials, labor, cost, markupValue, taxedBase, taxValue, sale, marginPct }
}

export function portMap(project: Project): PortAssignment[] {
  const items: { item: FloorItem; floorName: string }[] = []
  for (const floor of project.floors) {
    for (const item of floor.items) {
      if (item.kind !== 'rack') items.push({ item, floorName: floor.name })
    }
  }
  items.sort((a, b) => a.item.label.localeCompare(b.item.label, 'pt-BR'))

  let panelCursor = 1
  let dataCursor = 1
  let poeCursor = 1
  const rows: PortAssignment[] = []

  for (const { item, floorName } of items) {
    const poe = isPoe(item.kind)
    const count = Math.max(1, item.ports)
    const panelStart = panelCursor
    const panelEnd = panelCursor + count - 1
    panelCursor = panelEnd + 1
    const switchStart = poe ? poeCursor : dataCursor
    const switchEnd = switchStart + count - 1
    if (poe) poeCursor = switchEnd + 1
    else dataCursor = switchEnd + 1
    const panelIndex = Math.ceil(panelStart / 24)
    const switchIndex = Math.ceil(switchStart / (poe ? 16 : 24))
    rows.push({
      itemId: item.id,
      label: item.label,
      kind: item.kind,
      floorName,
      ports: count,
      panel: `PP${panelIndex}`,
      panelPorts: panelStart === panelEnd ? `${panelStart}` : `${panelStart}–${panelEnd}`,
      switchName: poe ? `SW-POE${switchIndex}` : `SW${switchIndex}`,
      switchPorts: switchStart === switchEnd ? `${switchStart}` : `${switchStart}–${switchEnd}`,
      poe,
    })
  }
  return rows
}

export function nextLabel(floor: Floor, kind: PointKind): string {
  const prefix: Record<PointKind, string> = {
    dados: 'D',
    ap: 'W',
    camera: 'C',
    tv: 'T',
    telefone: 'F',
    rack: 'R',
  }
  const used = new Set(floor.items.filter((item) => item.kind === kind).map((item) => item.label))
  let n = 1
  while (used.has(`${prefix[kind]}${String(n).padStart(2, '0')}`)) n += 1
  return `${prefix[kind]}${String(n).padStart(2, '0')}`
}

export function money(value: number): string {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

export function meters(value: number): string {
  return `${value.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} m`
}

export function round1(value: number): number {
  return Math.round(value * 10) / 10
}

export function scaleFromClicks(a: Vec, b: Vec, realMeters: number): number | null {
  const pixels = dist(a, b)
  if (pixels < 2 || realMeters <= 0) return null
  return realMeters / pixels
}
