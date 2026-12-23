import type { CatalogItem, DeviceKind } from './types'

export const CATALOG: CatalogItem[] = [
  {
    id: 'pp-24',
    kind: 'patch',
    model: 'Patch panel 24',
    category: 'Cabeamento',
    uHeight: 1,
    ports: 24,
    portFace: 'front',
    color: '#c5ccd3',
    accent: '#4b5563',
    depth: 0.12,
  },
  {
    id: 'sw-24',
    kind: 'switch',
    model: 'Switch 24 portas',
    category: 'Rede',
    uHeight: 1,
    ports: 24,
    portFace: 'front',
    color: '#1f2933',
    accent: '#38bdf8',
    depth: 0.32,
  },
  {
    id: 'fw-1u',
    kind: 'firewall',
    model: 'Firewall 1U',
    category: 'Segurança',
    uHeight: 1,
    ports: 8,
    portFace: 'front',
    color: '#111827',
    accent: '#f97316',
    depth: 0.28,
  },
  {
    id: 'media-1u',
    kind: 'media',
    model: 'Conversor de mídia',
    category: 'Rede',
    uHeight: 1,
    ports: 8,
    portFace: 'front',
    color: '#334155',
    accent: '#a78bfa',
    depth: 0.22,
  },
  {
    id: 'org-1u',
    kind: 'organizer',
    model: 'Organizador horizontal',
    category: 'Cabeamento',
    uHeight: 1,
    ports: 0,
    portFace: 'front',
    color: '#0f172a',
    accent: '#64748b',
    depth: 0.1,
  },
  {
    id: 'srv-2u',
    kind: 'server',
    model: 'Servidor 2U',
    category: 'Servidor',
    uHeight: 2,
    ports: 4,
    portFace: 'front',
    color: '#94a3b8',
    accent: '#0f172a',
    depth: 0.55,
  },
  {
    id: 'pdu-0u',
    kind: 'pdu',
    model: 'PDU vertical',
    category: 'Energia',
    uHeight: 0,
    ports: 8,
    portFace: 'rear',
    color: '#1e293b',
    accent: '#facc15',
    depth: 0.08,
  },
]

export const KIND_LABEL: Record<DeviceKind, string> = {
  patch: 'Patch panel',
  switch: 'Switch',
  firewall: 'Firewall',
  pdu: 'PDU',
  organizer: 'Organizador',
  media: 'Conversor',
  server: 'Servidor',
}

export function catalogById(id: string): CatalogItem {
  const item = CATALOG.find((entry) => entry.id === id)
  if (!item) throw new Error(`Catálogo sem o item ${id}`)
  return item
}
