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
  let best: RoutePath | null = null
  for (const tray of trays) {
    if (tray.points.length < 2) continue
    const start = projectOnPolyline(from, tray.points)
    const end = projectOnPolyline(to, tray.points)
    if (!start || !end) continue
    const along = slicePolyline(tray.points, start.along, end.along)
    const points = dedupe([from, start.point, ...along, end.point, to])
    const pixels = polylineLength(points)
    if (!best || pixels < best.pixels) best = { points, pixels }
  }
  if (best) return best
  const points = manhattanPath(from, to)
  return { points, pixels: polylineLength(points) }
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
