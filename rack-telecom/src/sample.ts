import type { Cable, Device, RackProject } from './types'
import { CABLE_COLORS } from './layout'

const devices: Device[] = [
  { id: 'pp-isp', catalogId: 'pp-24', name: 'PP-ISP-01', uStart: 42 },
  { id: 'fw-01', catalogId: 'fw-1u', name: 'FW-01', uStart: 41 },
  { id: 'fw-02', catalogId: 'fw-1u', name: 'FW-02', uStart: 40 },
  { id: 'pp-01', catalogId: 'pp-24', name: 'PP-01', uStart: 39 },
  { id: 'core-01', catalogId: 'sw-24', name: 'CORE-SW-01', uStart: 38 },
  { id: 'cm-01', catalogId: 'media-1u', name: 'CM-01', uStart: 37 },
  { id: 'core-02', catalogId: 'sw-24', name: 'CORE-SW-02', uStart: 36 },
  { id: 'pp-02', catalogId: 'pp-24', name: 'PP-02', uStart: 35 },
  { id: 'org-01', catalogId: 'org-1u', name: 'ORG-01', uStart: 34 },
  { id: 'srv-01', catalogId: 'srv-2u', name: 'SRV-01', uStart: 31 },
  { id: 'pdu-a', catalogId: 'pdu-0u', name: 'PDU-A', uStart: 1 },
  { id: 'pdu-b', catalogId: 'pdu-0u', name: 'PDU-B', uStart: 1 },
]

function link(
  id: string,
  fromDeviceId: string,
  fromPort: number,
  toDeviceId: string,
  toPort: number,
  media: Cable['media'],
  colorIndex: number,
): Cable {
  return {
    id,
    fromDeviceId,
    fromPort,
    toDeviceId,
    toPort,
    media,
    color: CABLE_COLORS[colorIndex % CABLE_COLORS.length],
  }
}

const cables: Cable[] = [
  link('c1', 'pp-isp', 1, 'fw-01', 1, 'Fibra OM4', 0),
  link('c2', 'pp-isp', 2, 'fw-02', 1, 'Fibra OM4', 1),
  link('c3', 'fw-01', 2, 'core-01', 1, 'Cat6', 2),
  link('c4', 'fw-02', 2, 'core-02', 1, 'Cat6', 3),
  link('c5', 'pp-01', 1, 'core-01', 2, 'Cat6', 4),
  link('c6', 'pp-01', 2, 'core-01', 3, 'Cat6', 0),
  link('c7', 'pp-01', 3, 'core-01', 4, 'Cat6', 1),
  link('c8', 'pp-01', 4, 'core-01', 5, 'Cat6', 5),
  link('c9', 'pp-02', 1, 'core-02', 2, 'Cat6', 2),
  link('c10', 'pp-02', 2, 'core-02', 3, 'Cat6', 6),
  link('c11', 'pp-02', 3, 'core-02', 4, 'Cat6', 7),
  link('c12', 'cm-01', 1, 'core-01', 24, 'Fibra OM4', 3),
  link('c13', 'cm-01', 2, 'core-02', 24, 'Fibra OM4', 1),
  link('c14', 'srv-01', 1, 'core-01', 23, 'Cat6', 4),
  link('c15', 'srv-01', 2, 'core-02', 23, 'Cat6', 5),
]

export function createSampleProject(): RackProject {
  return {
    name: 'Sala técnica · exemplo',
    rackUnits: 42,
    devices: devices.map((device) => ({ ...device })),
    cables: cables.map((cable) => ({ ...cable })),
  }
}
