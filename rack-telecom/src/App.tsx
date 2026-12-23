import { useEffect, useMemo, useRef, useState } from 'react'
import { CATALOG, catalogById, KIND_LABEL } from './catalog'
import { newId } from './ids'
import {
  cableCsv,
  canPlace,
  describePort,
  deviceHeight,
  findFreeSlot,
  nextCableColor,
  portIsFree,
  RACK_UNITS,
  usedUnits,
} from './layout'
import { createSampleProject } from './sample'
import { RackScene } from './scene/RackScene'
import { loadProject, saveProject } from './storage'
import type { LabelMode, PortRef, RackProject, ToolMode, ViewId } from './types'

const VIEWS: Array<{ id: ViewId; label: string }> = [
  { id: 'iso', label: 'Iso' },
  { id: 'front', label: 'Frontal' },
  { id: 'rear', label: 'Traseira' },
  { id: 'side', label: 'Lateral' },
  { id: 'top', label: 'Superior' },
  { id: 'room', label: 'Sala' },
]

function download(filename: string, text: string, type: string): void {
  const blob = new Blob([text], { type })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.click()
  URL.revokeObjectURL(url)
}

export default function App() {
  const viewportRef = useRef<HTMLDivElement>(null)
  const sceneRef = useRef<RackScene | null>(null)
  const [project, setProject] = useState<RackProject>(() => loadProject())
  const [view, setView] = useState<ViewId>('iso')
  const [labelMode, setLabelMode] = useState<LabelMode>('both')
  const [tool, setTool] = useState<ToolMode>('select')
  const [showLabels, setShowLabels] = useState(true)
  const [showCables, setShowCables] = useState(true)
  const [selectedDeviceId, setSelectedDeviceId] = useState<string | null>('core-01')
  const [selectedCableId, setSelectedCableId] = useState<string | null>(null)
  const [draftPort, setDraftPort] = useState<PortRef | null>(null)
  const [status, setStatus] = useState('Prévia para validação. O rack de exemplo já está montado.')
  const [webgl, setWebgl] = useState(true)

  const selected = project.devices.find((device) => device.id === selectedDeviceId) ?? null
  const selectedCatalog = selected ? catalogById(selected.catalogId) : null
  const used = usedUnits(project.devices)

  const handlersRef = useRef({
    onDevice: (_deviceId: string) => undefined,
    onPort: (_port: PortRef) => undefined,
    onEmpty: () => undefined,
  })

  useEffect(() => {
    handlersRef.current.onDevice = (deviceId: string) => {
      setSelectedDeviceId(deviceId)
      setSelectedCableId(null)
      const device = project.devices.find((item) => item.id === deviceId)
      if (device) setStatus(`${device.name} selecionado.`)
    }

    handlersRef.current.onPort = (port: PortRef) => {
      if (!portIsFree(project.cables, port) && !(draftPort && draftPort.deviceId === port.deviceId && draftPort.port === port.port)) {
        setStatus(`${describePort(project, port)} já tem cabo.`)
        return
      }
      setTool('cable')
      if (!draftPort) {
        setDraftPort(port)
        setSelectedDeviceId(port.deviceId)
        setStatus(`Origem: ${describePort(project, port)}. Clique na porta de destino.`)
        return
      }
      if (draftPort.deviceId === port.deviceId && draftPort.port === port.port) {
        setDraftPort(null)
        setStatus('Ligação cancelada.')
        return
      }
      const fromDevice = project.devices.find((device) => device.id === draftPort.deviceId)
      const toDevice = project.devices.find((device) => device.id === port.deviceId)
      if (!fromDevice || !toDevice) return
      const fiber = catalogById(fromDevice.catalogId).kind === 'media' || catalogById(toDevice.catalogId).kind === 'media'
      setProject((current) => ({
        ...current,
        cables: [
          ...current.cables,
          {
            id: newId('cabo'),
            fromDeviceId: draftPort.deviceId,
            fromPort: draftPort.port,
            toDeviceId: port.deviceId,
            toPort: port.port,
            color: nextCableColor(current.cables),
            media: fiber ? 'Fibra OM4' : 'Cat6',
          },
        ],
      }))
      setStatus(`Cabo ligado: ${describePort(project, draftPort)} → ${describePort(project, port)}.`)
      setDraftPort(null)
    }

    handlersRef.current.onEmpty = () => {
      setDraftPort(null)
    }
  }, [project, draftPort])

  useEffect(() => {
    const container = viewportRef.current
    if (!container) return
    const canvas = document.createElement('canvas')
    const ok = Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'))
    setWebgl(ok)
    if (!ok) return
    const scene = new RackScene(container, {
      onDevice: (deviceId) => handlersRef.current.onDevice(deviceId),
      onPort: (port) => handlersRef.current.onPort(port),
      onEmpty: () => handlersRef.current.onEmpty(),
    })
    sceneRef.current = scene
    return () => {
      scene.dispose()
      sceneRef.current = null
    }
  }, [])

  useEffect(() => {
    sceneRef.current?.sync({
      project,
      selectedDeviceId,
      selectedCableId,
      draftPort,
      labelMode,
      tool,
      showLabels,
      showCables,
    })
  }, [project, selectedDeviceId, selectedCableId, draftPort, labelMode, tool, showLabels, showCables])

  useEffect(() => {
    sceneRef.current?.setView(view)
  }, [view])

  useEffect(() => {
    saveProject(project)
  }, [project])

  const elevation = useMemo(() => {
    return Array.from({ length: RACK_UNITS }, (_, index) => {
      const unit = RACK_UNITS - index
      const device = project.devices.find((item) => {
        const height = deviceHeight(item)
        return height > 0 && unit >= item.uStart && unit < item.uStart + height
      })
      return { unit, device }
    })
  }, [project.devices])

  function addDevice(catalogId: string): void {
    const catalog = catalogById(catalogId)
    if (catalog.kind === 'pdu') {
      const count = project.devices.filter((device) => device.catalogId === 'pdu-0u').length
      if (count >= 2) {
        setStatus('A prévia aceita até duas PDUs na traseira.')
        return
      }
      const device = {
        id: newId('pdu'),
        catalogId,
        name: count === 0 ? 'PDU-A' : 'PDU-B',
        uStart: 1,
      }
      setProject((current) => ({ ...current, devices: [...current.devices, device] }))
      setSelectedDeviceId(device.id)
      setStatus(`${device.name} instalada na traseira.`)
      return
    }
    const slot = findFreeSlot(project.devices, catalog.uHeight)
    if (slot === null) {
      setStatus(`Não há ${catalog.uHeight}U livre neste rack.`)
      return
    }
    const device = {
      id: newId(catalog.kind),
      catalogId,
      name: `${catalog.model.split(' ')[0].toUpperCase()}-${project.devices.length + 1}`,
      uStart: slot,
    }
    setProject((current) => ({ ...current, devices: [...current.devices, device] }))
    setSelectedDeviceId(device.id)
    setStatus(`${device.name} entrou em ${slot}U.`)
  }

  function moveSelected(delta: number): void {
    if (!selected) return
    const height = deviceHeight(selected)
    const next = selected.uStart + delta
    if (!canPlace(project.devices, next, height, selected.id)) {
      setStatus('Esse movimento não cabe ou encontra outro equipamento.')
      return
    }
    setProject((current) => ({
      ...current,
      devices: current.devices.map((device) => (device.id === selected.id ? { ...device, uStart: next } : device)),
    }))
  }

  function renameSelected(name: string): void {
    if (!selected) return
    setProject((current) => ({
      ...current,
      devices: current.devices.map((device) => (device.id === selected.id ? { ...device, name } : device)),
    }))
  }

  function removeSelected(): void {
    if (!selected) return
    setProject((current) => ({
      ...current,
      devices: current.devices.filter((device) => device.id !== selected.id),
      cables: current.cables.filter((cable) => cable.fromDeviceId !== selected.id && cable.toDeviceId !== selected.id),
    }))
    setSelectedDeviceId(null)
    setStatus(`${selected.name} removido, junto com os cabos dele.`)
  }

  function removeCable(cableId: string): void {
    setProject((current) => ({ ...current, cables: current.cables.filter((cable) => cable.id !== cableId) }))
    setSelectedCableId(null)
    setStatus('Cabo removido.')
  }

  return (
    <div className="app">
      <header className="topbar">
        <div>
          <p className="eyebrow">Prévia · designer de rack</p>
          <h1>Rack Telecom</h1>
        </div>
        <div className="views" role="tablist" aria-label="Vistas">
          {VIEWS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={view === item.id ? 'active' : ''}
              data-testid={`view-${item.id}`}
              onClick={() => setView(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
        <div className="top-actions">
          <label>
            Etiqueta
            <select value={labelMode} onChange={(event) => setLabelMode(event.target.value as LabelMode)} data-testid="label-mode">
              <option value="name">Nome</option>
              <option value="device">Equipamento</option>
              <option value="both">Nome e equipamento</option>
            </select>
          </label>
          <button type="button" className={tool === 'cable' ? 'active' : ''} data-testid="tool-cable" onClick={() => setTool(tool === 'cable' ? 'select' : 'cable')}>
            {tool === 'cable' ? 'Ligando portas' : 'Ligar portas'}
          </button>
          <button type="button" className="ghost" onClick={() => setShowCables((value) => !value)}>
            {showCables ? 'Ocultar cabos' : 'Mostrar cabos'}
          </button>
          <button type="button" className="ghost" onClick={() => setShowLabels((value) => !value)}>
            {showLabels ? 'Ocultar etiquetas' : 'Mostrar etiquetas'}
          </button>
        </div>
      </header>

      <div className="workspace">
        <aside className="catalog">
          <h2>Catálogo</h2>
          <p>Toque para instalar no próximo U livre, de cima para baixo.</p>
          {CATALOG.map((item) => (
            <button key={item.id} type="button" className="catalog-item" data-testid={`add-${item.id}`} onClick={() => addDevice(item.id)}>
              <strong>{item.model}</strong>
              <span>
                {item.category} · {item.uHeight > 0 ? `${item.uHeight}U` : '0U'} · {item.ports} portas
              </span>
            </button>
          ))}
          <button
            type="button"
            className="ghost"
            data-testid="restore-sample"
            onClick={() => {
              setProject(createSampleProject())
              setSelectedDeviceId('core-01')
              setSelectedCableId(null)
              setDraftPort(null)
              setStatus('Exemplo restaurado.')
            }}
          >
            Restaurar exemplo
          </button>
        </aside>

        <main className="stage">
          <div className="viewport" ref={viewportRef} data-testid="viewport">
            {!webgl ? <p className="fallback">Este navegador não abriu o 3D. Use a elevação ao lado para validar o rack.</p> : null}
          </div>
          <p className="status" data-testid="status">
            {status}
          </p>
        </main>

        <aside className="inspector">
          <section>
            <h2>Rack 42U</h2>
            <p data-testid="occupancy">
              {used}U ocupados · {RACK_UNITS - used}U livres · {project.cables.length} cabos
            </p>
            <div className="elevation" aria-label="Elevação do rack">
              {elevation.map(({ unit, device }) => (
                <button
                  key={unit}
                  type="button"
                  className={device ? (device.id === selectedDeviceId ? 'u filled selected' : 'u filled') : 'u'}
                  onClick={() => {
                    if (!device) return
                    setSelectedDeviceId(device.id)
                    setSelectedCableId(null)
                  }}
                >
                  <span>{unit}</span>
                  <strong>{device ? device.name : 'livre'}</strong>
                </button>
              ))}
            </div>
          </section>

          <section>
            <h2>Seleção</h2>
            {selected && selectedCatalog ? (
              <div className="selection" data-testid="selection">
                <label>
                  Nome
                  <input value={selected.name} onChange={(event) => renameSelected(event.target.value)} />
                </label>
                <p>
                  {selectedCatalog.model} · {KIND_LABEL[selectedCatalog.kind]}
                  {selectedCatalog.uHeight > 0 ? ` · ${selected.uStart}U a ${selected.uStart + selectedCatalog.uHeight - 1}U` : ' · traseira'}
                </p>
                {selectedCatalog.uHeight > 0 ? (
                  <div className="row">
                    <button type="button" onClick={() => moveSelected(1)}>
                      Subir 1U
                    </button>
                    <button type="button" onClick={() => moveSelected(-1)}>
                      Descer 1U
                    </button>
                  </div>
                ) : null}
                <button type="button" className="danger" onClick={removeSelected}>
                  Remover equipamento
                </button>
                {selectedCatalog.ports > 0 ? (
                  <div className="ports" data-testid="port-list">
                    <p>{tool === 'cable' ? 'Clique numa porta livre para ligar.' : 'Portas deste equipamento.'}</p>
                    <div className="port-grid">
                      {Array.from({ length: selectedCatalog.ports }, (_, index) => {
                        const port = index + 1
                        const free = portIsFree(project.cables, { deviceId: selected.id, port })
                        const draft = draftPort?.deviceId === selected.id && draftPort.port === port
                        return (
                          <button
                            key={port}
                            type="button"
                            className={draft ? 'port draft' : free ? 'port' : 'port used'}
                            data-testid={`port-${selected.id}-${port}`}
                            onClick={() => handlersRef.current.onPort({ deviceId: selected.id, port })}
                          >
                            {port}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                ) : null}
              </div>
            ) : (
              <p>Clique numa etiqueta, num equipamento ou na elevação.</p>
            )}
          </section>

          <section>
            <div className="row spread">
              <h2>Cabos</h2>
              <button
                type="button"
                className="ghost"
                data-testid="export-csv"
                onClick={() => download('cabos-rack.csv', cableCsv(project), 'text/csv')}
              >
                Exportar CSV
              </button>
            </div>
            <ul className="cables">
              {project.cables.map((cable, index) => (
                <li key={cable.id}>
                  <button
                    type="button"
                    className={selectedCableId === cable.id ? 'cable selected' : 'cable'}
                    onClick={() => {
                      setSelectedCableId(cable.id)
                      setSelectedDeviceId(null)
                    }}
                  >
                    <i style={{ background: cable.color }} />
                    <span>
                      C{String(index + 1).padStart(2, '0')} · {describePort(project, { deviceId: cable.fromDeviceId, port: cable.fromPort })} →{' '}
                      {describePort(project, { deviceId: cable.toDeviceId, port: cable.toPort })}
                    </span>
                  </button>
                  <button type="button" className="ghost" onClick={() => removeCable(cable.id)}>
                    Tirar
                  </button>
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>
    </div>
  )
}
