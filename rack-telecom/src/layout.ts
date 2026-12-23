import { catalogById } from './catalog'
import type { Cable, Device, PortRef, RackProject } from './types'

export const RACK_UNITS = 42
export const U_METERS = 0.04445
export const RACK_WIDTH = 0.6
export const RACK_DEPTH = 1.0
export const RACK_BOTTOM = 0.08

export const CABLE_COLORS = ['#f5c542', '#f97316', '#22d3ee', '#ef4444', '#111827', '#84cc16', '#e879f9', '#60a5fa']

export function deviceHeight(device: Device): number {
  return catalogById(device.catalogId).uHeight
}

export function occupies(device: Device): number[] {
  const height = deviceHeight(device)
  if (height <= 0) return []
  return Array.from({ length: height }, (_, index) => device.uStart + index)
}

export function usedUnits(devices: Device[]): number {
  return devices.reduce((sum, device) => sum + Math.max(deviceHeight(device), 0), 0)
}

export function canPlace(devices: Device[], uStart: number, height: number, ignoreId?: string): boolean {
  if (height <= 0) return true
  if (uStart < 1 || uStart + height - 1 > RACK_UNITS) return false
  const taken = new Set<number>()
  for (const device of devices) {
    if (device.id === ignoreId) continue
    for (const unit of occupies(device)) taken.add(unit)
  }
  for (let unit = uStart; unit < uStart + height; unit += 1) {
    if (taken.has(unit)) return false
  }
  return true
}

export function findFreeSlot(devices: Device[], height: number): number | null {
  if (height <= 0) return 1
  for (let uStart = RACK_UNITS - height + 1; uStart >= 1; uStart -= 1) {
    if (canPlace(devices, uStart, height)) return uStart
  }
  return null
}

export function uCenterY(uStart: number, height: number): number {
  const units = Math.max(height, 1)
  return RACK_BOTTOM + (uStart - 1) * U_METERS + (units * U_METERS) / 2
}

export function portKey(ref: PortRef): string {
  return `${ref.deviceId}:${ref.port}`
}

export function cableUsesPort(cable: Cable, ref: PortRef): boolean {
  return (
    (cable.fromDeviceId === ref.deviceId && cable.fromPort === ref.port) ||
    (cable.toDeviceId === ref.deviceId && cable.toPort === ref.port)
  )
}

export function portIsFree(cables: Cable[], ref: PortRef): boolean {
  return !cables.some((cable) => cableUsesPort(cable, ref))
}

export function describePort(project: RackProject, ref: PortRef): string {
  const device = project.devices.find((item) => item.id === ref.deviceId)
  if (!device) return `porta ${ref.port}`
  return `${device.name} / ${ref.port}`
}

export function cableCsv(project: RackProject): string {
  const header = 'cabo,origem,destino,meio,cor'
  const rows = project.cables.map((cable, index) => {
    const from = describePort(project, { deviceId: cable.fromDeviceId, port: cable.fromPort })
    const to = describePort(project, { deviceId: cable.toDeviceId, port: cable.toPort })
    return [`C${String(index + 1).padStart(2, '0')}`, from, to, cable.media, cable.color].join(',')
  })
  return [header, ...rows].join('\n')
}

export function nextCableColor(cables: Cable[]): string {
  return CABLE_COLORS[cables.length % CABLE_COLORS.length]
}
