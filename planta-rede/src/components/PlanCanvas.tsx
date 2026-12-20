import { useEffect, useRef, type PointerEvent } from 'react'
import { KIND_COLOR, KIND_LETTER } from '../data/defaults'
import { cableRuns } from '../lib/calc'
import { bestRssi, heatColor } from '../lib/wifi'
import type { Floor, Project, Tool, Vec } from '../types'

interface Props {
  project: Project
  floor: Floor
  tool: Tool
  selectedId: string | null
  showWifi: boolean
  showCameras: boolean
  draft: Vec[]
  onCanvasClick: (point: Vec, detail: number) => void
  onDragItem: (id: string, point: Vec) => void
  onSelect: (id: string | null) => void
}

export function PlanCanvas({
  project,
  floor,
  tool,
  selectedId,
  showWifi,
  showCameras,
  draft,
  onCanvasClick,
  onDragItem,
  onSelect,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const imageRef = useRef<HTMLImageElement | null>(null)
  const dragRef = useRef<string | null>(null)

  useEffect(() => {
    if (!floor.planDataUrl) {
      imageRef.current = null
      draw()
      return
    }
    const image = new Image()
    image.onload = () => {
      imageRef.current = image
      draw()
    }
    image.src = floor.planDataUrl
    // draw closes over latest floor; image load is the trigger
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [floor.planDataUrl])

  useEffect(() => {
    draw()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project, floor, selectedId, showWifi, showCameras, draft])

  function draw() {
    const canvas = canvasRef.current
    if (!canvas) return
    const context = canvas.getContext('2d')
    if (!context) return
    canvas.width = floor.planWidth
    canvas.height = floor.planHeight
    context.fillStyle = '#f3efe6'
    context.fillRect(0, 0, canvas.width, canvas.height)
    if (imageRef.current) {
      context.drawImage(imageRef.current, 0, 0, floor.planWidth, floor.planHeight)
    } else {
      context.strokeStyle = '#ddd4c4'
      context.lineWidth = 1
      for (let x = 0; x < floor.planWidth; x += 40) {
        context.beginPath()
        context.moveTo(x, 0)
        context.lineTo(x, floor.planHeight)
        context.stroke()
      }
      for (let y = 0; y < floor.planHeight; y += 40) {
        context.beginPath()
        context.moveTo(0, y)
        context.lineTo(floor.planWidth, y)
        context.stroke()
      }
    }

    if (showWifi) {
      const step = 12
      for (let y = 0; y < floor.planHeight; y += step) {
        for (let x = 0; x < floor.planWidth; x += step) {
          const rssi = bestRssi(floor, { x: x + step / 2, y: y + step / 2 })
          if (rssi === null) continue
          context.fillStyle = heatColor(rssi, project.wifiTargetDbm)
          context.fillRect(x, y, step, step)
        }
      }
    }

    if (floor.coverage.length >= 3) {
      context.beginPath()
      context.moveTo(floor.coverage[0].x, floor.coverage[0].y)
      for (const point of floor.coverage.slice(1)) context.lineTo(point.x, point.y)
      context.closePath()
      context.strokeStyle = 'rgba(15, 90, 70, 0.8)'
      context.setLineDash([6, 4])
      context.stroke()
      context.setLineDash([])
    }

    for (const wall of floor.walls) {
      context.beginPath()
      context.moveTo(wall.a.x, wall.a.y)
      context.lineTo(wall.b.x, wall.b.y)
      context.strokeStyle = wall.material === 'concreto' ? '#1f2933' : '#5c5346'
      context.lineWidth = wall.material === 'vidro' ? 2 : 4
      context.stroke()
    }

    for (const tray of floor.trays ?? []) {
      if (tray.points.length < 2) continue
      context.beginPath()
      context.moveTo(tray.points[0].x, tray.points[0].y)
      for (const point of tray.points.slice(1)) context.lineTo(point.x, point.y)
      context.strokeStyle = '#b45309'
      context.lineWidth = 3
      context.setLineDash([8, 5])
      context.stroke()
      context.setLineDash([])
    }

    for (const conduit of floor.conduits ?? []) {
      if (conduit.points.length < 2) continue
      context.beginPath()
      context.moveTo(conduit.points[0].x, conduit.points[0].y)
      for (const point of conduit.points.slice(1)) context.lineTo(point.x, point.y)
      context.strokeStyle = '#1d4e89'
      context.lineWidth = conduit.diameter === '3/4' ? 3 : conduit.diameter === '1' ? 4.5 : 6
      context.lineCap = 'round'
      context.stroke()
      const mid = conduit.points[Math.floor(conduit.points.length / 2)]
      context.fillStyle = '#1d4e89'
      context.font = '10px sans-serif'
      context.textAlign = 'left'
      context.fillText(`${conduit.diameter}"`, mid.x + 4, mid.y - 4)
    }

    const runs = cableRuns(project).filter((run) => run.floorId === floor.id)
    for (const run of runs) {
      if (run.path.length < 2) continue
      context.beginPath()
      context.moveTo(run.path[0].x, run.path[0].y)
      for (const point of run.path.slice(1)) context.lineTo(point.x, point.y)
      context.strokeStyle = run.overLimit ? '#b42318' : run.manual ? '#0f5f46' : 'rgba(29, 111, 138, 0.8)'
      context.lineWidth = selectedId === run.itemId ? 3 : 1.6
      context.stroke()
    }

    if (showCameras) {
      const scale = floor.metersPerPixel ?? 0.025
      for (const item of floor.items) {
        if (item.kind !== 'camera' || item.id !== selectedId) continue
        const range = item.rangeM / scale
        const start = ((item.rotation - item.fovDeg / 2) * Math.PI) / 180
        const end = ((item.rotation + item.fovDeg / 2) * Math.PI) / 180
        context.beginPath()
        context.moveTo(item.x, item.y)
        context.arc(item.x, item.y, range, start, end)
        context.closePath()
          context.fillStyle = 'rgba(154, 52, 18, 0.22)'
        context.fill()
      }
    }

    if (draft.length > 0) {
      context.beginPath()
      context.moveTo(draft[0].x, draft[0].y)
      for (const point of draft.slice(1)) context.lineTo(point.x, point.y)
      context.strokeStyle = '#0f5f46'
      context.lineWidth = 2
      context.stroke()
      for (const point of draft) {
        context.beginPath()
        context.arc(point.x, point.y, 4, 0, Math.PI * 2)
        context.fillStyle = '#0f5f46'
        context.fill()
      }
    }

    for (const item of floor.items) {
      const selected = item.id === selectedId
      context.beginPath()
      context.arc(item.x, item.y, selected ? 15 : 13, 0, Math.PI * 2)
      context.fillStyle = KIND_COLOR[item.kind]
      context.fill()
      context.lineWidth = selected ? 3 : 1.5
      context.strokeStyle = '#fff'
      context.stroke()
      context.fillStyle = '#fff'
      context.font = 'bold 11px sans-serif'
      context.textAlign = 'center'
      context.textBaseline = 'middle'
      context.fillText(KIND_LETTER[item.kind], item.x, item.y + 0.5)
      context.fillStyle = '#24302c'
      context.font = '11px sans-serif'
      context.fillText(item.label, item.x, item.y + 24)
    }
  }

  function toPoint(event: PointerEvent<HTMLCanvasElement>): Vec {
    const canvas = canvasRef.current!
    const rect = canvas.getBoundingClientRect()
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    }
  }

  function itemAt(point: Vec): string | null {
    for (let i = floor.items.length - 1; i >= 0; i -= 1) {
      const item = floor.items[i]
      if (Math.hypot(point.x - item.x, point.y - item.y) <= 16) return item.id
    }
    return null
  }

  return (
    <canvas
      ref={canvasRef}
      className="plan-canvas"
      data-testid="plan-canvas"
      onPointerDown={(event) => {
        const point = toPoint(event)
        if (tool === 'select' || tool === 'erase') {
          const id = itemAt(point)
          onSelect(id)
          if (tool === 'select' && id) {
            dragRef.current = id
            event.currentTarget.setPointerCapture(event.pointerId)
          }
          if (tool === 'erase') onCanvasClick(point, event.detail)
          return
        }
        onCanvasClick(point, event.detail)
      }}
      onPointerMove={(event) => {
        if (!dragRef.current) return
        onDragItem(dragRef.current, toPoint(event))
      }}
      onPointerUp={() => {
        dragRef.current = null
      }}
      onDoubleClick={(event) => {
        const canvas = canvasRef.current
        if (!canvas) return
        const rect = canvas.getBoundingClientRect()
        onCanvasClick(
          {
            x: ((event.clientX - rect.left) / rect.width) * canvas.width,
            y: ((event.clientY - rect.top) / rect.height) * canvas.height,
          },
          2,
        )
      }}
    />
  )
}
