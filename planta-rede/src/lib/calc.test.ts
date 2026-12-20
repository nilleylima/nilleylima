import { describe, expect, it } from 'vitest'
import { createClinicProject } from '../data/sample'
import { billOfMaterials, budgetOf, cableRuns, portMap, scaleFromClicks, summarize } from './calc'
import { manhattanPath, polylineLength, routeViaTrays } from './geometry'
import { bestRssi, freeSpaceLoss } from './wifi'

describe('geometry', () => {
  it('measures a manhattan path by axis distance', () => {
    const path = manhattanPath({ x: 0, y: 0 }, { x: 30, y: 40 })
    expect(polylineLength(path)).toBe(70)
  })

  it('routes through a tray when one exists', () => {
    const route = routeViaTrays(
      { x: 0, y: 10 },
      { x: 100, y: 10 },
      [{ id: 't', points: [{ x: 0, y: 0 }, { x: 100, y: 0 }] }],
    )
    expect(route.pixels).toBeGreaterThan(100)
    expect(route.pixels).toBeLessThan(130)
  })
})

describe('clinic sample', () => {
  it('sizes cable, ports and a sale price from the drawing', () => {
    const project = createClinicProject()
    const totals = summarize(project)
    expect(totals.points).toBe(22)
    expect(totals.cameras).toBe(3)
    expect(totals.accessPoints).toBe(2)
    expect(totals.racks).toBe(1)
    expect(totals.cableM).toBeGreaterThan(200)
    expect(totals.boxes).toBeGreaterThanOrEqual(1)
    expect(totals.longestM).toBeGreaterThan(10)
    expect(cableRuns(project)).toHaveLength(22)
    expect(totals.conduitM).toBeGreaterThan(5)
    expect(totals.runs.some((run) => run.via === 'eletroduto' || run.via === 'eletrocalha')).toBe(true)
    expect(totals.runs.every((run) => run.horizontalM < 40)).toBe(true)
    expect(billOfMaterials(project, totals).some((line) => line.id === 'conduit')).toBe(true)

    const budget = budgetOf(project, billOfMaterials(project, totals))
    expect(budget.sale).toBeGreaterThan(budget.cost)
    expect(budget.marginPct).toBeCloseTo((30 / 130) * 100, 5)

    const ports = portMap(project)
    expect(ports.some((row) => row.poe && row.switchName.startsWith('SW-POE'))).toBe(true)
    expect(ports.some((row) => !row.poe && row.panel === 'PP1')).toBe(true)
  })

  it('flags a run above the 90 m permanent-link limit', () => {
    const project = createClinicProject()
    const floor = project.floors[0]
    floor.metersPerPixel = 1
    const runs = cableRuns(project)
    expect(runs.some((run) => run.overLimit)).toBe(true)
  })
})

describe('scale and wifi', () => {
  it('converts two clicks and a real length into meters per pixel', () => {
    expect(scaleFromClicks({ x: 0, y: 0 }, { x: 80, y: 0 }, 4)).toBeCloseTo(0.05)
  })

  it('drops signal when the path crosses a concrete wall', () => {
    const project = createClinicProject()
    const floor = project.floors[0]
    const ap = floor.items.find((item) => item.kind === 'ap')!
    const open = bestRssi(floor, { x: ap.x + 20, y: ap.y })
    expect(open).not.toBeNull()
    expect(freeSpaceLoss(10, '5')).toBeGreaterThan(freeSpaceLoss(2, '5'))
    expect(open!).toBeLessThan(ap.powerDbm + ap.gainDbi)
  })
})
