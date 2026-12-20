import type { Company, FloorItem, PointKind, PriceTable, WallMaterial } from '../types'

export const KIND_LABEL: Record<PointKind, string> = {
  dados: 'Dados',
  ap: 'Access Point',
  camera: 'Câmera',
  tv: 'TV',
  telefone: 'Telefone',
  rack: 'Rack',
}

export const KIND_LETTER: Record<PointKind, string> = {
  dados: 'D',
  ap: 'W',
  camera: 'C',
  tv: 'T',
  telefone: 'F',
  rack: 'R',
}

export const KIND_COLOR: Record<PointKind, string> = {
  dados: '#1d6f8a',
  ap: '#0f7a4a',
  camera: '#9a3412',
  tv: '#6d28d9',
  telefone: '#a16207',
  rack: '#1f2933',
}

export const WALL_LOSS: Record<WallMaterial, number> = {
  drywall: 3,
  madeira: 4,
  vidro: 2,
  alvenaria: 6,
  concreto: 12,
}

export const WALL_LABEL: Record<WallMaterial, string> = {
  drywall: 'Drywall',
  madeira: 'Madeira',
  vidro: 'Vidro',
  alvenaria: 'Alvenaria',
  concreto: 'Concreto',
}

export const DEFAULT_PRICES: PriceTable = {
  cablePerM: 2.4,
  connector: 1.8,
  patchCord: 14,
  keystone: 9,
  patchPanel24: 289,
  switch24: 980,
  switchPoe16: 1680,
  accessPoint: 740,
  camera: 460,
  nvr: 1290,
  rack12u: 720,
  nobreak: 1350,
  trayPerM: 38,
  conduitPerM: 7.8,
  conduitCurve: 3.2,
  condulete: 5.4,
}

export const DEFAULT_COMPANY: Company = {
  name: 'Sua empresa',
  phone: '',
  email: '',
  validityDays: 15,
}

export const CABLE_LIMIT_M = 90
export const CABLE_BOX_M = 305
export const RISER_PER_FLOOR_M = 3.5

export function defaultPorts(kind: PointKind): number {
  if (kind === 'dados') return 2
  if (kind === 'rack') return 0
  return 1
}

export function isPoe(kind: PointKind): boolean {
  return kind === 'ap' || kind === 'camera'
}

export function blankItem(kind: PointKind, x: number, y: number, label: string): FloorItem {
  return {
    id: crypto.randomUUID(),
    kind,
    x,
    y,
    label,
    ports: defaultPorts(kind),
    notes: '',
    fovDeg: 80,
    rangeM: 12,
    rotation: 0,
    apModel: 'Wi-Fi 6 indoor',
    band: '5',
    powerDbm: 20,
    gainDbi: 3,
  }
}
