export type PointKind = 'dados' | 'ap' | 'camera' | 'tv' | 'telefone' | 'rack'

export type WallMaterial = 'drywall' | 'alvenaria' | 'concreto' | 'vidro' | 'madeira'

export type CableCategory = 'Cat5e' | 'Cat6' | 'Cat6A'

export type Pathway = 'forro' | 'piso' | 'eletrocalha' | 'eletroduto'

export type ConduitDiameter = '3/4' | '1' | '1.1/4'

export type WifiBand = '2.4' | '5' | '6'

export type Tool =
  | 'select'
  | 'scale'
  | 'wall'
  | 'tray'
  | 'conduit'
  | 'launch'
  | 'area'
  | 'rack'
  | 'dados'
  | 'ap'
  | 'camera'
  | 'tv'
  | 'telefone'
  | 'erase'

export type EditorTab =
  | 'planta'
  | 'lancamento'
  | 'wifi'
  | 'rack'
  | 'materiais'
  | 'orcamento'
  | 'topologia'
  | 'proposta'

export interface Vec {
  x: number
  y: number
}

export interface FloorItem {
  id: string
  kind: PointKind
  x: number
  y: number
  label: string
  ports: number
  notes: string
  fovDeg: number
  rangeM: number
  rotation: number
  apModel: string
  band: WifiBand
  powerDbm: number
  gainDbi: number
}

export interface Wall {
  id: string
  a: Vec
  b: Vec
  material: WallMaterial
}

export interface Tray {
  id: string
  points: Vec[]
}

export interface Conduit {
  id: string
  points: Vec[]
  diameter: ConduitDiameter
}

export interface CableLaunch {
  itemId: string
  points: Vec[]
}

export interface Floor {
  id: string
  name: string
  level: number
  planDataUrl: string | null
  planWidth: number
  planHeight: number
  metersPerPixel: number | null
  items: FloorItem[]
  walls: Wall[]
  trays: Tray[]
  conduits: Conduit[]
  launches: CableLaunch[]
  coverage: Vec[]
  riser: Vec | null
}

export interface PriceTable {
  cablePerM: number
  connector: number
  patchCord: number
  keystone: number
  patchPanel24: number
  switch24: number
  switchPoe16: number
  accessPoint: number
  camera: number
  nvr: number
  rack12u: number
  nobreak: number
  trayPerM: number
  conduitPerM: number
  conduitCurve: number
  condulete: number
}

export interface Company {
  name: string
  phone: string
  email: string
  validityDays: number
}

export interface Approval {
  name: string
  at: string
  status: 'approved' | 'changes'
  note: string
}

export interface Project {
  id: string
  name: string
  client: string
  address: string
  createdAt: string
  updatedAt: string
  cableCategory: CableCategory
  pathway: Pathway
  verticalDropM: number
  patchSlackM: number
  wasteFactor: number
  floors: Floor[]
  mainFloorId: string
  prices: PriceTable
  markupPct: number
  taxPct: number
  laborPerPoint: number
  laborPerRack: number
  travel: number
  wifiTargetDbm: number
  company: Company
  approval: Approval | null
  proposalNote: string
}

export interface CableRun {
  itemId: string
  floorId: string
  label: string
  kind: PointKind
  meters: number
  horizontalM: number
  dropM: number
  path: Vec[]
  overLimit: boolean
  manual: boolean
  via: 'manual' | 'eletrocalha' | 'eletroduto' | 'livre'
}

export interface BomLine {
  id: string
  category: string
  description: string
  unit: string
  qty: number
  unitPrice: number
}

export interface PortAssignment {
  itemId: string
  label: string
  kind: PointKind
  floorName: string
  ports: number
  panel: string
  panelPorts: string
  switchName: string
  switchPorts: string
  poe: boolean
}

export interface WifiStats {
  areaM2: number
  coveredPct: number
  worstDbm: number
  averageDbm: number
  samples: number
}
