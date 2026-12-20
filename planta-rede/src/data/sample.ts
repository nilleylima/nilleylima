import { DEFAULT_COMPANY, DEFAULT_PRICES, blankItem } from './defaults'
import type { Floor, FloorItem, Project, Vec, Wall, WallMaterial } from '../types'
import { uid } from '../lib/ids'

const PX = 40

function m(x: number, y: number): Vec {
  return { x: 40 + x * PX, y: 36 + y * PX }
}

function wall(ax: number, ay: number, bx: number, by: number, material: WallMaterial): Wall {
  return { id: uid(), a: m(ax, ay), b: m(bx, by), material }
}

function place(
  kind: FloorItem['kind'],
  x: number,
  y: number,
  label: string,
  extra: Partial<FloorItem> = {},
): FloorItem {
  const point = m(x, y)
  return { ...blankItem(kind, point.x, point.y, label), ...extra, x: point.x, y: point.y, label }
}

function clinicSvg(): string {
  const rooms: { x: number; y: number; w: number; h: number; name: string }[] = [
    { x: 0, y: 0, w: 6, h: 4.2, name: 'Recepção' },
    { x: 6, y: 0, w: 4.2, h: 4.2, name: 'Espera' },
    { x: 10.2, y: 0, w: 3.6, h: 4.2, name: 'Copa' },
    { x: 13.8, y: 0, w: 4.2, h: 4.2, name: 'Administração' },
    { x: 0, y: 5.6, w: 4.4, h: 4.4, name: 'Consultório 1' },
    { x: 4.4, y: 5.6, w: 4.4, h: 4.4, name: 'Consultório 2' },
    { x: 8.8, y: 5.6, w: 4.4, h: 4.4, name: 'Consultório 3' },
    { x: 13.2, y: 5.6, w: 4.8, h: 4.4, name: 'Sala técnica' },
  ]
  const body = rooms
    .map((room) => {
      const x = 40 + room.x * PX
      const y = 36 + room.y * PX
      return `<rect x="${x}" y="${y}" width="${room.w * PX}" height="${room.h * PX}" fill="#f7f4ee" stroke="#3d4a45" stroke-width="3"/>
      <text x="${x + 10}" y="${y + 22}" font-family="Georgia, serif" font-size="13" fill="#5c675f">${room.name}</text>`
    })
    .join('')
  const corridor = `<rect x="${40}" y="${36 + 4.2 * PX}" width="${18 * PX}" height="${1.4 * PX}" fill="#efe8dc" stroke="#3d4a45" stroke-width="3"/>
    <text x="${52}" y="${36 + 4.2 * PX + 28}" font-family="Georgia, serif" font-size="13" fill="#5c675f">Circulação</text>
    <line x1="${40}" y1="${36 + 11.2 * PX}" x2="${40 + 4 * PX}" y2="${36 + 11.2 * PX}" stroke="#1d4e89" stroke-width="2"/>
    <text x="${40}" y="${36 + 11.2 * PX + 16}" font-family="sans-serif" font-size="11" fill="#1d4e89">4,00 m</text>`
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="540" viewBox="0 0 800 540">
    <rect width="800" height="540" fill="#e7e1d6"/>
    <text x="40" y="24" font-family="Georgia, serif" font-size="16" fill="#24302c">Clínica Horizonte · pavimento térreo</text>
    ${body}${corridor}
  </svg>`
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

export function createClinicProject(): Project {
  const floorId = uid()
  const coverage = [m(0, 0), m(18, 0), m(18, 10), m(0, 10)]
  const floor: Floor = {
    id: floorId,
    name: 'Térreo',
    level: 0,
    planDataUrl: clinicSvg(),
    planWidth: 800,
    planHeight: 540,
    metersPerPixel: 1 / PX,
    items: [
      place('rack', 15.6, 7.6, 'R01'),
      place('dados', 1.2, 1.4, 'D01'),
      place('dados', 2.6, 3.4, 'D02', { ports: 1 }),
      place('tv', 4.8, 1.2, 'T01', { ports: 1 }),
      place('telefone', 1.4, 3.6, 'F01', { ports: 1 }),
      place('dados', 7.2, 1.3, 'D03'),
      place('dados', 8.8, 3.3, 'D04', { ports: 1 }),
      place('dados', 11.2, 1.4, 'D05', { ports: 1 }),
      place('dados', 12.6, 3.2, 'D06', { ports: 1 }),
      place('dados', 14.6, 1.3, 'D07'),
      place('dados', 16.8, 2.8, 'D08'),
      place('dados', 1.3, 6.6, 'D09'),
      place('dados', 3.4, 8.8, 'D10', { ports: 1 }),
      place('dados', 5.4, 6.6, 'D11'),
      place('dados', 7.6, 8.8, 'D12', { ports: 1 }),
      place('dados', 9.8, 6.6, 'D13'),
      place('dados', 12.0, 8.8, 'D14', { ports: 1 }),
      place('dados', 14.2, 6.4, 'D15', { ports: 1 }),
      place('ap', 4.6, 4.9, 'W01'),
      place('ap', 13.4, 4.9, 'W02'),
      place('camera', 0.6, 0.5, 'C01', { ports: 1, rotation: 40, rangeM: 10 }),
      place('camera', 17.4, 0.5, 'C02', { ports: 1, rotation: 140, rangeM: 10 }),
      place('camera', 9.0, 9.6, 'C03', { ports: 1, rotation: 270, rangeM: 9 }),
    ],
    walls: [
      wall(0, 0, 18, 0, 'alvenaria'),
      wall(18, 0, 18, 10, 'alvenaria'),
      wall(18, 10, 0, 10, 'alvenaria'),
      wall(0, 10, 0, 0, 'alvenaria'),
      wall(6, 0, 6, 4.2, 'drywall'),
      wall(10.2, 0, 10.2, 4.2, 'drywall'),
      wall(13.8, 0, 13.8, 4.2, 'alvenaria'),
      wall(0, 4.2, 18, 4.2, 'alvenaria'),
      wall(0, 5.6, 18, 5.6, 'alvenaria'),
      wall(4.4, 5.6, 4.4, 10, 'drywall'),
      wall(8.8, 5.6, 8.8, 10, 'drywall'),
      wall(13.2, 5.6, 13.2, 10, 'concreto'),
      wall(2.2, 0, 3.6, 0, 'vidro'),
    ],
    trays: [
      {
        id: uid(),
        points: [m(0.8, 4.9), m(15.6, 4.9), m(15.6, 7.4)],
      },
    ],
    conduits: [
      { id: uid(), diameter: '3/4', points: [m(2.0, 4.9), m(2.0, 3.4)] },
      { id: uid(), diameter: '3/4', points: [m(7.2, 4.9), m(7.2, 2.2)] },
      { id: uid(), diameter: '3/4', points: [m(2.2, 5.6), m(2.2, 7.4)] },
      { id: uid(), diameter: '1', points: [m(11.0, 5.6), m(11.0, 8.2)] },
    ],
    launches: [],
    coverage,
    riser: null,
  }

  const now = new Date().toISOString()
  return {
    id: uid(),
    name: 'Clínica Horizonte',
    client: 'Clínica Horizonte',
    address: 'Rua das Acácias, 120',
    createdAt: now,
    updatedAt: now,
    cableCategory: 'Cat6',
    pathway: 'forro',
    verticalDropM: 3,
    patchSlackM: 2,
    wasteFactor: 0.1,
    floors: [floor],
    mainFloorId: floorId,
    prices: { ...DEFAULT_PRICES },
    markupPct: 30,
    taxPct: 6,
    laborPerPoint: 90,
    laborPerRack: 380,
    travel: 180,
    wifiTargetDbm: -67,
    company: { ...DEFAULT_COMPANY, name: 'NSL Soluções em TI' },
    approval: null,
    proposalNote:
      'Pré-projeto para orçamento. Rotas, quantidades e valores devem ser confirmados em vistoria antes da execução.',
  }
}

export function createBlankProject(name: string, client: string): Project {
  const floorId = uid()
  const now = new Date().toISOString()
  const floor: Floor = {
    id: floorId,
    name: 'Térreo',
    level: 0,
    planDataUrl: null,
    planWidth: 960,
    planHeight: 640,
    metersPerPixel: null,
    items: [],
    walls: [],
    trays: [],
    conduits: [],
    launches: [],
    coverage: [],
    riser: null,
  }
  return {
    id: uid(),
    name,
    client,
    address: '',
    createdAt: now,
    updatedAt: now,
    cableCategory: 'Cat6',
    pathway: 'eletrocalha',
    verticalDropM: 3,
    patchSlackM: 2,
    wasteFactor: 0.1,
    floors: [floor],
    mainFloorId: floorId,
    prices: { ...DEFAULT_PRICES },
    markupPct: 30,
    taxPct: 6,
    laborPerPoint: 90,
    laborPerRack: 380,
    travel: 0,
    wifiTargetDbm: -67,
    company: { ...DEFAULT_COMPANY },
    approval: null,
    proposalNote:
      'Pré-projeto para orçamento. Rotas, quantidades e valores devem ser confirmados em vistoria antes da execução.',
  }
}
