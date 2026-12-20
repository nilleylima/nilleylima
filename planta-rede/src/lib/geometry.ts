import type { Tray, Vec } from '../types'

export function dist(a: Vec, b: Vec): number {
  return Math.hypot(a.x - b.x, a.y - b.y)
}

export function polylineLength(points: Vec[]): number {
  let total = 0
  for (let i = 1; i < points.length; i += 1) {
    total += dist(points[i - 1], points[i])
  }
  return total
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export interface Projection {
  point: Vec
  distance: number
  along: number
}

export function projectOnSegment(p: Vec, a: Vec, b: Vec): { point: Vec; t: number; distance: number } {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const len2 = dx * dx + dy * dy
  const t = len2 === 0 ? 0 : clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / len2, 0, 1)
  const point = { x: a.x + dx * t, y: a.y + dy * t }
  return { point, t, distance: dist(p, point) }
}

export function projectOnPolyline(p: Vec, points: Vec[]): Projection | null {
  if (points.length === 0) return null
  if (points.length === 1) {
    return { point: points[0], distance: dist(p, points[0]), along: 0 }
  }
  let best: Projection | null = null
  let walked = 0
  for (let i = 1; i < points.length; i += 1) {
    const seg = projectOnSegment(p, points[i - 1], points[i])
    const along = walked + dist(points[i - 1], seg.point)
    if (!best || seg.distance < best.distance) {
      best = { point: seg.point, distance: seg.distance, along }
    }
    walked += dist(points[i - 1], points[i])
  }
  return best
}

export function pointAlongPolyline(points: Vec[], along: number): Vec {
  if (points.length === 0) return { x: 0, y: 0 }
  if (points.length === 1) return points[0]
  let remaining = Math.max(0, along)
  for (let i = 1; i < points.length; i += 1) {
    const length = dist(points[i - 1], points[i])
    if (remaining <= length || i === points.length - 1) {
      const t = length === 0 ? 0 : clamp(remaining / length, 0, 1)
      return {
        x: points[i - 1].x + (points[i].x - points[i - 1].x) * t,
        y: points[i - 1].y + (points[i].y - points[i - 1].y) * t,
      }
    }
    remaining -= length
  }
  return points[points.length - 1]
}

export function slicePolyline(points: Vec[], fromAlong: number, toAlong: number): Vec[] {
  if (points.length < 2) return points.slice()
  const start = Math.min(fromAlong, toAlong)
  const end = Math.max(fromAlong, toAlong)
  const result: Vec[] = [pointAlongPolyline(points, start)]
  let walked = 0
  for (let i = 1; i < points.length; i += 1) {
    const length = dist(points[i - 1], points[i])
    const next = walked + length
    if (next > start && walked < end && walked >= start) {
      result.push(points[i - 1])
    }
    if (walked > start && walked < end) {
      result.push(points[i])
    }
    walked = next
  }
  const last = pointAlongPolyline(points, end)
  const tail = result[result.length - 1]
  if (!tail || dist(tail, last) > 0.01) result.push(last)
  if (fromAlong > toAlong) result.reverse()
  return dedupe(result)
}

function dedupe(points: Vec[]): Vec[] {
  const out: Vec[] = []
  for (const point of points) {
    const prev = out[out.length - 1]
    if (!prev || dist(prev, point) > 0.4) out.push(point)
  }
  return out
}

export function manhattanPath(a: Vec, b: Vec): Vec[] {
  if (Math.abs(a.x - b.x) < 0.5 || Math.abs(a.y - b.y) < 0.5) return [a, b]
  return [a, { x: b.x, y: a.y }, b]
}

export interface RoutePath {
  points: Vec[]
  pixels: number
}

export function routeViaTrays(from: Vec, to: Vec, trays: Tray[]): RoutePath {
  return routeViaPaths(
    from,
    to,
    trays.map((tray) => ({ id: tray.id, points: tray.points, kind: 'eletrocalha' as const })),
  ).route
}

type InfraPath = { id: string; points: Vec[]; kind: 'eletrocalha' | 'eletroduto' }

function alongPath(from: Vec, to: Vec, path: InfraPath): RoutePath | null {
  const start = projectOnPolyline(from, path.points)
  const end = projectOnPolyline(to, path.points)
  if (!start || !end) return null
  const points = dedupe([from, start.point, ...slicePolyline(path.points, start.along, end.along), end.point, to])
  return { points, pixels: polylineLength(points) }
}

function nearestEnd(path: InfraPath, target: Vec): Vec {
  const first = path.points[0]
  const last = path.points[path.points.length - 1]
  return dist(first, target) <= dist(last, target) ? first : last
}

export function routeViaPaths(
  from: Vec,
  to: Vec,
  paths: InfraPath[],
  snapPx = 90,
): { route: RoutePath; via: 'eletrocalha' | 'eletroduto' | 'livre' } {
  const usable = paths.filter((path) => path.points.length >= 2)
  let best: RoutePath | null = null
  let via: 'eletrocalha' | 'eletroduto' | 'livre' = 'livre'

  const consider = (route: RoutePath | null, kind: 'eletrocalha' | 'eletroduto') => {
    if (!route) return
    if (!best || route.pixels < best.pixels) {
      best = route
      via = kind
    }
  }

  for (const path of usable) {
    const start = projectOnPolyline(from, path.points)
    const end = projectOnPolyline(to, path.points)
    if (!start || !end) continue
    if (start.distance <= snapPx && end.distance <= snapPx) consider(alongPath(from, to, path), path.kind)
  }

  const entries = usable.filter((path) => (projectOnPolyline(from, path.points)?.distance ?? Infinity) <= snapPx)
  const exits = usable.filter((path) => (projectOnPolyline(to, path.points)?.distance ?? Infinity) <= snapPx)
  for (const entry of entries) {
    for (const exit of exits) {
      if (entry.id === exit.id) continue
      const leave = nearestEnd(entry, to)
      const arrive = projectOnPolyline(leave, exit.points)
      const entryStart = projectOnPolyline(from, entry.points)
      const exitEnd = projectOnPolyline(to, exit.points)
      if (!arrive || !entryStart || !exitEnd) continue
      const points = dedupe([
        from,
        entryStart.point,
        ...slicePolyline(entry.points, entryStart.along, leave === entry.points[0] ? 0 : polylineLength(entry.points)),
        leave,
        arrive.point,
        ...slicePolyline(exit.points, arrive.along, exitEnd.along),
        exitEnd.point,
        to,
      ])
      consider({ points, pixels: polylineLength(points) }, entry.kind === 'eletroduto' || exit.kind === 'eletroduto' ? 'eletroduto' : 'eletrocalha')
    }
  }

  if (best) return { route: best, via }
  const points = manhattanPath(from, to)
  return { route: { points, pixels: polylineLength(points) }, via: 'livre' }
}

export function countBends(points: Vec[]): number {
  let bends = 0
  for (let i = 1; i < points.length - 1; i += 1) {
    const a = points[i - 1]
    const b = points[i]
    const c = points[i + 1]
    const abx = b.x - a.x
    const aby = b.y - a.y
    const bcx = c.x - b.x
    const bcy = c.y - b.y
    const cross = Math.abs(abx * bcy - aby * bcx)
    const dot = abx * bcx + aby * bcy
    if (cross > 8 || dot < 0) bends += 1
  }
  return bends
}

export function segmentsCross(a: Vec, b: Vec, c: Vec, d: Vec): boolean {
  const orient = (p: Vec, q: Vec, r: Vec) => (q.y - p.y) * (r.x - q.x) - (q.x - p.x) * (r.y - q.y)
  const onSeg = (p: Vec, q: Vec, r: Vec) =>
    Math.min(p.x, r.x) - 1e-6 <= q.x &&
    q.x <= Math.max(p.x, r.x) + 1e-6 &&
    Math.min(p.y, r.y) - 1e-6 <= q.y &&
    q.y <= Math.max(p.y, r.y) + 1e-6

  const o1 = orient(a, b, c)
  const o2 = orient(a, b, d)
  const o3 = orient(c, d, a)
  const o4 = orient(c, d, b)

  if (o1 === 0 && onSeg(a, c, b)) return true
  if (o2 === 0 && onSeg(a, d, b)) return true
  if (o3 === 0 && onSeg(c, a, d)) return true
  if (o4 === 0 && onSeg(c, b, d)) return true
  return o1 > 0 !== o2 > 0 && o3 > 0 !== o4 > 0
}

export function pointInPolygon(point: Vec, polygon: Vec[]): boolean {
  if (polygon.length < 3) return true
  let inside = false
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i, i += 1) {
    const a = polygon[i]
    const b = polygon[j]
    const intersect =
      a.y > point.y !== b.y > point.y &&
      point.x < ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y + 0.0) + a.x
    if (intersect) inside = !inside
  }
  return inside
}

export function polygonAreaPx(polygon: Vec[]): number {
  if (polygon.length < 3) return 0
  let area = 0
  for (let i = 0; i < polygon.length; i += 1) {
    const a = polygon[i]
    const b = polygon[(i + 1) % polygon.length]
    area += a.x * b.y - b.x * a.y
  }
  return Math.abs(area) / 2
}

export function hitItem(x: number, y: number, ix: number, iy: number, radius = 16): boolean {
  return Math.hypot(x - ix, y - iy) <= radius
}
