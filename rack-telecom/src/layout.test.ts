import { describe, expect, it } from 'vitest'
import { canPlace, cableCsv, findFreeSlot, portIsFree, usedUnits } from './layout'
import { createSampleProject } from './sample'

describe('rack layout', () => {
  it('keeps the sample inside a 42U rack without overlap', () => {
    const project = createSampleProject()
    expect(usedUnits(project.devices)).toBe(11)
    for (const device of project.devices) {
      const others = project.devices.filter((item) => item.id !== device.id)
      const height = device.catalogId === 'srv-2u' ? 2 : device.catalogId === 'pdu-0u' ? 0 : 1
      expect(canPlace(others, device.uStart, height)).toBe(true)
    }
  })

  it('finds the next free slot from the top', () => {
    const project = createSampleProject()
    expect(findFreeSlot(project.devices, 1)).toBe(33)
    expect(canPlace(project.devices, 42, 1)).toBe(false)
  })

  it('blocks a port that already has a cable', () => {
    const project = createSampleProject()
    expect(portIsFree(project.cables, { deviceId: 'pp-isp', port: 1 })).toBe(false)
    expect(portIsFree(project.cables, { deviceId: 'pp-isp', port: 8 })).toBe(true)
  })

  it('exports the cable list with both ends', () => {
    const csv = cableCsv(createSampleProject())
    expect(csv.split('\n')[0]).toBe('cabo,origem,destino,meio,cor')
    expect(csv).toContain('PP-ISP-01 / 1,FW-01 / 1,Fibra OM4')
  })
})
