export type DeviceKind = 'patch' | 'switch' | 'firewall' | 'pdu' | 'organizer' | 'media' | 'server'

export type Face = 'front' | 'rear'

export type LabelMode = 'name' | 'device' | 'both'

export type ViewId = 'iso' | 'front' | 'rear' | 'side' | 'top' | 'room'

export type ToolMode = 'select' | 'cable'

export interface CatalogItem {
  id: string
  kind: DeviceKind
  model: string
  category: string
  uHeight: number
  ports: number
  portFace: Face
  color: string
  accent: string
  depth: number
}

export interface Device {
  id: string
  catalogId: string
  name: string
  uStart: number
}

export interface Cable {
  id: string
  fromDeviceId: string
  fromPort: number
  toDeviceId: string
  toPort: number
  color: string
  media: 'Cat6' | 'Fibra OM4'
}

export interface RackProject {
  name: string
  rackUnits: number
  devices: Device[]
  cables: Cable[]
}

export interface PortRef {
  deviceId: string
  port: number
}
