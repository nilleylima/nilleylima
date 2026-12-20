import { WALL_LOSS } from '../data/defaults'
import type { Floor, FloorItem, Vec, WifiStats } from '../types'
import { pointInPolygon, polygonAreaPx, segmentsCross } from './geometry'

const BAND_MHZ = { '2.4': 2437, '5': 5500, '6': 6500 } as const

export function freeSpaceLoss(distanceM: number, band: FloorItem['band']): number {
  const d = Math.max(distanceM, 0.5)
  return 20 * Math.log10(d) + 20 * Math.log10(BAND_MHZ[band]) - 27.55
}

export function wallLoss(floor: Floor, from: Vec, to: Vec): number {
  let loss = 0
  for (const wall of floor.walls) {
    if (segmentsCross(from, to, wall.a, wall.b)) loss += WALL_LOSS[wall.material]
  }
  return loss
}

export function rssiAt(floor: Floor, point: Vec, ap: FloorItem): number {
  const scale = floor.metersPerPixel ?? 0.025
  const distanceM = Math.hypot(point.x - ap.x, point.y - ap.y) * scale
  const loss = freeSpaceLoss(distanceM, ap.band) + wallLoss(floor, { x: ap.x, y: ap.y }, point)
  return ap.powerDbm + ap.gainDbi - loss
}

export function bestRssi(floor: Floor, point: Vec): number | null {
  const aps = floor.items.filter((item) => item.kind === 'ap')
  if (aps.length === 0) return null
  let best = -120
  for (const ap of aps) best = Math.max(best, rssiAt(floor, point, ap))
  return best
}

export function heatColor(dbm: number, target: number): string {
  if (dbm >= target) {
    const t = Math.min(1, (dbm - target) / 20)
    const r = Math.round(34 + (1 - t) * 40)
    const g = Math.round(140 + t * 50)
    const b = Math.round(90)
    return `rgba(${r}, ${g}, ${b}, 0.55)`
  }
  if (dbm >= target - 10) return 'rgba(217, 148, 36, 0.5)'
  return 'rgba(185, 56, 48, 0.48)'
}

export function wifiStats(floor: Floor, target: number, step = 14): WifiStats {
  const scale = floor.metersPerPixel ?? 0
  const polygon =
    floor.coverage.length >= 3
      ? floor.coverage
      : [
          { x: 0, y: 0 },
          { x: floor.planWidth, y: 0 },
          { x: floor.planWidth, y: floor.planHeight },
          { x: 0, y: floor.planHeight },
        ]
  let samples = 0
  let covered = 0
  let worst = 0
  let sum = 0
  let seen = false
  for (let y = step / 2; y < floor.planHeight; y += step) {
    for (let x = step / 2; x < floor.planWidth; x += step) {
      if (!pointInPolygon({ x, y }, polygon)) continue
      const rssi = bestRssi(floor, { x, y })
      if (rssi === null) continue
      samples += 1
      sum += rssi
      if (!seen || rssi < worst) worst = rssi
      seen = true
      if (rssi >= target) covered += 1
    }
  }
  const areaPx = floor.coverage.length >= 3 ? polygonAreaPx(floor.coverage) : floor.planWidth * floor.planHeight
  return {
    areaM2: scale ? areaPx * scale * scale : 0,
    coveredPct: samples === 0 ? 0 : (covered / samples) * 100,
    worstDbm: seen ? worst : 0,
    averageDbm: samples === 0 ? 0 : sum / samples,
    samples,
  }
}
