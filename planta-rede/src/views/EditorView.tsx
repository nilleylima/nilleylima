import { useMemo, useRef, useState } from 'react'
import { PlanCanvas } from '../components/PlanCanvas'
import { KIND_LABEL, WALL_LABEL, blankItem } from '../data/defaults'
import {
  billOfMaterials,
  budgetOf,
  meters,
  money,
  nextLabel,
  portMap,
  scaleFromClicks,
  summarize,
} from '../lib/calc'
import { readPlanFile } from '../lib/planFile'
import { uid } from '../lib/ids'
import { wifiStats } from '../lib/wifi'
import type {
  CableCategory,
  ConduitDiameter,
  EditorTab,
  Floor,
  Pathway,
  PointKind,
  Project,
  Tool,
  Vec,
  WallMaterial,
} from '../types'

const TOOLS: { id: Tool; label: string }[] = [
  { id: 'select', label: 'Selecionar' },
  { id: 'scale', label: 'Escala' },
  { id: 'wall', label: 'Parede' },
  { id: 'tray', label: 'Eletrocalha' },
  { id: 'conduit', label: 'Eletroduto' },
  { id: 'launch', label: 'Lançar cabo' },
  { id: 'area', label: 'Área Wi-Fi' },
  { id: 'rack', label: 'Rack' },
  { id: 'dados', label: 'Dados' },
  { id: 'ap', label: 'AP' },
  { id: 'camera', label: 'Câmera' },
  { id: 'tv', label: 'TV' },
  { id: 'telefone', label: 'Telefone' },
  { id: 'erase', label: 'Apagar' },
]

const TABS: { id: EditorTab; label: string }[] = [
  { id: 'planta', label: 'Planta' },
  { id: 'lancamento', label: 'Lançamento' },
  { id: 'wifi', label: 'Wi-Fi' },
  { id: 'rack', label: 'Rack' },
  { id: 'materiais', label: 'Materiais' },
  { id: 'orcamento', label: 'Orçamento' },
  { id: 'topologia', label: 'Topologia' },
  { id: 'proposta', label: 'Proposta' },
]

interface Props {
  project: Project
  onChange: (project: Project) => void
  onBack: () => void
}

export function EditorView({ project, onChange, onBack }: Props) {
  const [floorId, setFloorId] = useState(project.floors[0]?.id ?? '')
  const [tool, setTool] = useState<Tool>('select')
  const [tab, setTab] = useState<EditorTab>('planta')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [draft, setDraft] = useState<Vec[]>([])
  const [wallMaterial, setWallMaterial] = useState<WallMaterial>('alvenaria')
  const [conduitDiameter, setConduitDiameter] = useState<ConduitDiameter>('3/4')
  const [scaleMeters, setScaleMeters] = useState('4')
  const [status, setStatus] = useState(
    project.floors[0]?.metersPerPixel
      ? 'Selecione um ponto para editar, ou use as ferramentas para incluir novos itens.'
      : 'Envie a planta, marque a escala e posicione o rack antes de medir os cabos.',
  )
  const [pdfPage, setPdfPage] = useState(1)
  const fileRef = useRef<HTMLInputElement>(null)

  const floor = project.floors.find((item) => item.id === floorId) ?? project.floors[0]
  const totals = useMemo(() => summarize(project), [project])
  const lines = useMemo(() => billOfMaterials(project, totals), [project, totals])
  const budget = useMemo(() => budgetOf(project, lines), [project, lines])
  const ports = useMemo(() => portMap(project), [project])
  const selected = floor?.items.find((item) => item.id === selectedId) ?? null
  const wifi = floor ? wifiStats(floor, project.wifiTargetDbm) : null

  if (!floor) return null

  function commit(next: Project) {
    onChange(next)
  }

  function updateFloor(mutator: (current: Floor) => Floor) {
    commit({
      ...project,
      floors: project.floors.map((item) => (item.id === floor.id ? mutator(item) : item)),
    })
  }

  function updateProject(patch: Partial<Project>) {
    commit({ ...project, ...patch })
  }

  async function onUpload(file: File | undefined) {
    if (!file) return
    try {
      const plan = await readPlanFile(file, pdfPage)
      updateFloor((current) => ({
        ...current,
        planDataUrl: plan.dataUrl,
        planWidth: plan.width,
        planHeight: plan.height,
        metersPerPixel: null,
      }))
      setStatus(
        plan.pageCount > 1
          ? `PDF com ${plan.pageCount} páginas. Página ${pdfPage} carregada. Marque a escala.`
          : 'Planta carregada. Use a ferramenta Escala e clique nas pontas de uma medida conhecida.',
      )
      setTool('scale')
    } catch {
      setStatus('Não foi possível ler este arquivo. Envie PDF, PNG ou JPG.')
    }
  }

  function placeKind(kind: PointKind, point: Vec) {
    const item = blankItem(kind, point.x, point.y, nextLabel(floor, kind))
    updateFloor((current) => ({ ...current, items: [...current.items, item] }))
    setSelectedId(item.id)
  }

  function onCanvasClick(point: Vec, detail: number) {
    if (tool === 'erase') {
      const hit = [...floor.items].reverse().find((item) => Math.hypot(item.x - point.x, item.y - point.y) <= 16)
      if (hit) {
        updateFloor((current) => ({ ...current, items: current.items.filter((item) => item.id !== hit.id) }))
        setSelectedId(null)
      }
      return
    }
    if (tool === 'scale') {
      const next = [...draft, point].slice(-2)
      setDraft(next)
      if (next.length === 2) {
        const value = Number(scaleMeters.replace(',', '.'))
        const scale = scaleFromClicks(next[0], next[1], value)
        if (!scale) {
          setStatus('Informe a medida real em metros e clique de novo nas duas pontas.')
          return
        }
        updateFloor((current) => ({ ...current, metersPerPixel: scale }))
        setDraft([])
        setStatus(`Escala gravada: ${value.toLocaleString('pt-BR')} m entre os dois pontos.`)
        setTool('select')
      } else {
        setStatus('Clique na outra ponta da medida conhecida.')
      }
      return
    }
    if (tool === 'wall') {
      const next = [...draft, point]
      setDraft(next)
      if (next.length === 2) {
        updateFloor((current) => ({
          ...current,
          walls: [...current.walls, { id: uid(), a: next[0], b: next[1], material: wallMaterial }],
        }))
        setDraft([])
      }
      return
    }
    if (tool === 'tray' || tool === 'conduit' || tool === 'area' || tool === 'launch') {
      if (tool === 'launch' && !selectedId) {
        setStatus('Selecione o ponto e depois use Lançar cabo para desenhar o caminho até o rack.')
        return
      }
      const minimum = tool === 'area' ? 3 : 2
      if (detail >= 2 && draft.length >= minimum) {
        if (tool === 'tray') {
          updateFloor((current) => ({ ...current, trays: [...current.trays, { id: uid(), points: draft }] }))
          setStatus('Eletrocalha fechada. Os cabos passam a seguir esse caminho.')
        } else if (tool === 'conduit') {
          updateFloor((current) => ({
            ...current,
            conduits: [...(current.conduits ?? []), { id: uid(), points: draft, diameter: conduitDiameter }],
          }))
          setStatus(`Eletroduto ${conduitDiameter}" lançado. Os cabos podem seguir esse tubo.`)
        } else if (tool === 'launch' && selectedId) {
          const item = floor.items.find((entry) => entry.id === selectedId)
          const rack = floor.items.find((entry) => entry.kind === 'rack')
          const points = item ? [ { x: item.x, y: item.y }, ...draft, ...(rack ? [{ x: rack.x, y: rack.y }] : []) ] : draft
          updateFloor((current) => ({
            ...current,
            launches: [...(current.launches ?? []).filter((launch) => launch.itemId !== selectedId), { itemId: selectedId, points }],
          }))
          setStatus('Lançamento manual gravado para o ponto selecionado.')
        } else {
          updateFloor((current) => ({ ...current, coverage: draft }))
          setStatus('Área de cobertura definida.')
        }
        setDraft([])
        return
      }
      setDraft((current) => [...current, point])
      setStatus(
        tool === 'launch'
          ? 'Clique o caminho do cabo. Dê um duplo clique para terminar no rack.'
          : 'Continue clicando. Dê um duplo clique para fechar.',
      )
      return
    }
    if (tool === 'rack' || tool === 'dados' || tool === 'ap' || tool === 'camera' || tool === 'tv' || tool === 'telefone') {
      placeKind(tool, point)
    }
  }

  const proposalUrl = `${location.origin}${location.pathname}#/proposta/${project.id}`

  return (
    <div className="editor">
      <header className="editor-top">
        <button type="button" className="ghost" onClick={onBack}>
          Projetos
        </button>
        <div>
          <strong>{project.name}</strong>
          <span>{project.client || 'Sem cliente'}</span>
        </div>
        <nav className="tabs">
          {TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              data-testid={`tab-${item.id}`}
              className={tab === item.id ? 'active' : ''}
              onClick={() => setTab(item.id)}
            >
              {item.label}
            </button>
          ))}
        </nav>
      </header>

      <div className="statbar" data-testid="statbar">
        <span>{totals.points} pontos</span>
        <span>{totals.ports} portas</span>
        <span>{totals.cameras} câmeras</span>
        <span>{meters(totals.cableM)} de cabo</span>
        <span>{totals.boxes} cx</span>
        <span>maior lance {meters(totals.longestM)}</span>
        <span className={totals.overLimit ? 'warn' : ''}>
          {totals.overLimit ? `${totals.overLimit} acima de 90 m` : 'lances dentro de 90 m'}
        </span>
        <span>{money(budget.sale)}</span>
      </div>

      {tab === 'planta' || tab === 'wifi' || tab === 'lancamento' ? (
        <div className="workspace">
          <aside className="tools">
            {TOOLS.map((item) => (
              <button
                key={item.id}
                type="button"
                data-testid={`tool-${item.id}`}
                className={tool === item.id ? 'active' : ''}
                onClick={() => {
                  setTool(item.id)
                  setDraft([])
                }}
              >
                {item.label}
              </button>
            ))}
          </aside>
          <section className="canvas-wrap">
            <PlanCanvas
              project={project}
              floor={floor}
              tool={tool}
              selectedId={selectedId}
              showWifi={tab === 'wifi'}
              showCameras={tab === 'planta'}
              draft={draft}
              onCanvasClick={onCanvasClick}
              onSelect={setSelectedId}
              onDragItem={(id, point) => {
                updateFloor((current) => ({
                  ...current,
                  items: current.items.map((item) => (item.id === id ? { ...item, x: point.x, y: point.y } : item)),
                }))
              }}
            />
            <p className="hint">{status}</p>
          </section>
          <aside className="inspector">
            <label>
              Pavimento
              <select value={floor.id} onChange={(event) => setFloorId(event.target.value)}>
                {project.floors.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              className="ghost"
              onClick={() => {
                const id = uid()
                const level = project.floors.length
                commit({
                  ...project,
                  floors: [
                    ...project.floors,
                    {
                      id,
                      name: `${level + 1}º pavimento`,
                      level,
                      planDataUrl: null,
                      planWidth: floor.planWidth,
                      planHeight: floor.planHeight,
                      metersPerPixel: floor.metersPerPixel,
                      items: [],
                      walls: [],
                      trays: [],
                      conduits: [],
                      launches: [],
                      coverage: [],
                      riser: { x: floor.planWidth * 0.8, y: floor.planHeight * 0.5 },
                    },
                  ],
                })
                setFloorId(id)
              }}
            >
              Adicionar pavimento
            </button>
            <div className="file-button">
              <span>Enviar planta PDF, PNG ou JPG</span>
              <input
                ref={fileRef}
                data-testid="upload-plan"
                type="file"
                hidden
                accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
                onChange={(event) => void onUpload(event.target.files?.[0])}
              />
              <button type="button" className="ghost" onClick={() => fileRef.current?.click()}>
                Escolher arquivo
              </button>
            </div>
            <label>
              Página do PDF
              <input
                type="number"
                min={1}
                value={pdfPage}
                onChange={(event) => setPdfPage(Number(event.target.value) || 1)}
              />
            </label>
            <label>
              Medida da escala (m)
              <input value={scaleMeters} onChange={(event) => setScaleMeters(event.target.value)} />
            </label>
            <label>
              Material da parede
              <select value={wallMaterial} onChange={(event) => setWallMaterial(event.target.value as WallMaterial)}>
                {Object.entries(WALL_LABEL).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Cabo
              <select
                value={project.cableCategory}
                onChange={(event) => updateProject({ cableCategory: event.target.value as CableCategory })}
              >
                <option>Cat5e</option>
                <option>Cat6</option>
                <option>Cat6A</option>
              </select>
            </label>
            <label>
              Caminho
              <select
                value={project.pathway}
                onChange={(event) => updateProject({ pathway: event.target.value as Pathway })}
              >
                <option value="forro">Forro</option>
                <option value="piso">Piso</option>
                <option value="eletrocalha">Eletrocalha</option>
                <option value="eletroduto">Eletroduto</option>
              </select>
            </label>
            <label>
              Bitola do eletroduto
              <select
                value={conduitDiameter}
                onChange={(event) => setConduitDiameter(event.target.value as ConduitDiameter)}
              >
                <option value="3/4">3/4"</option>
                <option value="1">1"</option>
                <option value="1.1/4">1 1/4"</option>
              </select>
            </label>
            <p className="scale-readout">
              {floor.metersPerPixel
                ? `Escala: 1 px = ${floor.metersPerPixel.toLocaleString('pt-BR', { maximumFractionDigits: 4 })} m`
                : 'Escala ainda não marcada'}
            </p>
            {tab === 'lancamento' ? (
              <div className="wifi-card" data-testid="launch-summary">
                <h3>Lançamento de cabos</h3>
                <p>{totals.runs.length} lançamentos</p>
                <p>{meters(totals.cableM)} no total</p>
                <p>Eletrocalha {meters(totals.trayM)}</p>
                <p>Eletroduto {meters(totals.conduitM)}</p>
                <p className="fine">Verde é lançamento manual. Azul segue eletrocalha ou eletroduto.</p>
              </div>
            ) : null}
            {tab === 'wifi' && wifi ? (
              <div className="wifi-card" data-testid="wifi-stats">
                <h3>Cobertura simulada</h3>
                <p>Área {wifi.areaM2.toLocaleString('pt-BR', { maximumFractionDigits: 0 })} m²</p>
                <p>{wifi.coveredPct.toLocaleString('pt-BR', { maximumFractionDigits: 0 })}% na meta de {project.wifiTargetDbm} dBm</p>
                <p>Pior ponto {wifi.worstDbm.toLocaleString('pt-BR', { maximumFractionDigits: 0 })} dBm</p>
                <p>Sinal médio {wifi.averageDbm.toLocaleString('pt-BR', { maximumFractionDigits: 0 })} dBm</p>
                <label>
                  Meta (dBm)
                  <input
                    type="number"
                    value={project.wifiTargetDbm}
                    onChange={(event) => updateProject({ wifiTargetDbm: Number(event.target.value) })}
                  />
                </label>
                <p className="fine">Simulação preditiva para pré-projeto. Confirme com medição no local.</p>
              </div>
            ) : null}
            {selected ? (
              <div className="selection">
                <h3>
                  {selected.label} · {KIND_LABEL[selected.kind]}
                </h3>
                <label>
                  Nome
                  <input
                    value={selected.label}
                    onChange={(event) =>
                      updateFloor((current) => ({
                        ...current,
                        items: current.items.map((item) =>
                          item.id === selected.id ? { ...item, label: event.target.value } : item,
                        ),
                      }))
                    }
                  />
                </label>
                {selected.kind !== 'rack' ? (
                  <label>
                    Portas
                    <input
                      type="number"
                      min={1}
                      value={selected.ports}
                      onChange={(event) =>
                        updateFloor((current) => ({
                          ...current,
                          items: current.items.map((item) =>
                            item.id === selected.id ? { ...item, ports: Number(event.target.value) || 1 } : item,
                          ),
                        }))
                      }
                    />
                  </label>
                ) : null}
                {selected.kind === 'ap' ? (
                  <>
                    <label>
                      Banda
                      <select
                        value={selected.band}
                        onChange={(event) =>
                          updateFloor((current) => ({
                            ...current,
                            items: current.items.map((item) =>
                              item.id === selected.id
                                ? { ...item, band: event.target.value as typeof selected.band }
                                : item,
                            ),
                          }))
                        }
                      >
                        <option value="2.4">2,4 GHz</option>
                        <option value="5">5 GHz</option>
                        <option value="6">6 GHz</option>
                      </select>
                    </label>
                    <label>
                      Potência (dBm)
                      <input
                        type="number"
                        value={selected.powerDbm}
                        onChange={(event) =>
                          updateFloor((current) => ({
                            ...current,
                            items: current.items.map((item) =>
                              item.id === selected.id ? { ...item, powerDbm: Number(event.target.value) } : item,
                            ),
                          }))
                        }
                      />
                    </label>
                  </>
                ) : null}
                {selected.kind === 'camera' ? (
                  <>
                    <label>
                      Direção (graus)
                      <input
                        type="number"
                        value={selected.rotation}
                        onChange={(event) =>
                          updateFloor((current) => ({
                            ...current,
                            items: current.items.map((item) =>
                              item.id === selected.id ? { ...item, rotation: Number(event.target.value) } : item,
                            ),
                          }))
                        }
                      />
                    </label>
                    <label>
                      Alcance (m)
                      <input
                        type="number"
                        value={selected.rangeM}
                        onChange={(event) =>
                          updateFloor((current) => ({
                            ...current,
                            items: current.items.map((item) =>
                              item.id === selected.id ? { ...item, rangeM: Number(event.target.value) } : item,
                            ),
                          }))
                        }
                      />
                    </label>
                  </>
                ) : null}
                {(floor.launches ?? []).some((launch) => launch.itemId === selected.id) ? (
                  <button
                    type="button"
                    className="ghost"
                    onClick={() =>
                      updateFloor((current) => ({
                        ...current,
                        launches: (current.launches ?? []).filter((launch) => launch.itemId !== selected.id),
                      }))
                    }
                  >
                    Voltar ao lançamento automático
                  </button>
                ) : null}
                <label>
                  Nota de obra
                  <textarea
                    value={selected.notes}
                    onChange={(event) =>
                      updateFloor((current) => ({
                        ...current,
                        items: current.items.map((item) =>
                          item.id === selected.id ? { ...item, notes: event.target.value } : item,
                        ),
                      }))
                    }
                  />
                </label>
              </div>
            ) : (
              <p className="fine">Selecione um ponto para editar portas, AP ou câmera.</p>
            )}
            {totals.runs.filter((run) => run.floorId === floor.id && run.overLimit).length > 0 ? (
              <p className="warn">Há lance acima de 90 m. Revise a posição do rack ou acrescente um segundo rack.</p>
            ) : null}
          </aside>
        </div>
      ) : null}

      {tab === 'lancamento' ? (
        <section className="panel-page" data-testid="launch-panel">
          <h2>Lançamento de cabos</h2>
          <p>Cada linha é o cabo de um ponto até o rack, pelo caminho desenhado na planta.</p>
          <table>
            <thead>
              <tr>
                <th>Ponto</th>
                <th>Caminho</th>
                <th>Horizontal</th>
                <th>Descida e folga</th>
                <th>Total</th>
                <th>Situação</th>
              </tr>
            </thead>
            <tbody>
              {totals.runs
                .filter((run) => run.floorId === floor.id)
                .map((run) => (
                  <tr key={run.itemId}>
                    <td>{run.label}</td>
                    <td>
                      {run.via === 'manual'
                        ? 'Manual'
                        : run.via === 'eletroduto'
                          ? 'Eletroduto'
                          : run.via === 'eletrocalha'
                            ? 'Eletrocalha'
                            : 'Livre'}
                    </td>
                    <td>{meters(run.horizontalM)}</td>
                    <td>{meters(run.dropM)}</td>
                    <td>{meters(run.meters)}</td>
                    <td>{run.overLimit ? 'Acima de 90 m' : 'Dentro de 90 m'}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </section>
      ) : null}

      {tab === 'rack' ? <RackPanel project={project} totals={totals} /> : null}
      {tab === 'materiais' ? <MaterialsPanel lines={lines} /> : null}
      {tab === 'orcamento' ? (
        <BudgetPanel project={project} budget={budget} onChange={updateProject} />
      ) : null}
      {tab === 'topologia' ? <TopologyPanel project={project} ports={ports} totals={totals} /> : null}
      {tab === 'proposta' ? (
        <ProposalEditor
          project={project}
          sale={budget.sale}
          url={proposalUrl}
          onChange={updateProject}
        />
      ) : null}
    </div>
  )
}

function RackPanel({ project, totals }: { project: Project; totals: ReturnType<typeof summarize> }) {
  const units = [
    { name: 'Patch panel 24', u: totals.patchPanels },
    { name: 'Switch de dados', u: totals.switchesData },
    { name: 'Switch PoE', u: totals.switchesPoe },
    { name: 'NVR', u: totals.cameras > 0 ? 1 : 0 },
    { name: 'Organizador', u: 1 },
  ]
  const used = units.reduce((sum, item) => sum + item.u, 0)
  const poeWatts = totals.accessPoints * 15 + totals.cameras * 8
  return (
    <section className="panel-page" data-testid="rack-panel">
      <h2>Rack sugerido a partir do projeto</h2>
      <p>
        {project.floors.length} pavimento(s). O rack principal fica em{' '}
        {project.floors.find((floor) => floor.id === project.mainFloorId)?.name}. A prumada soma 3,5 m por pavimento.
      </p>
      <div className="rack">
        {Array.from({ length: 12 }, (_, index) => {
          const slot = 12 - index
          let cursor = 0
          let label = 'livre'
          for (const unit of units) {
            for (let n = 0; n < unit.u; n += 1) {
              cursor += 1
              if (cursor === slot) label = unit.name
            }
          }
          return (
            <div key={slot} className={label === 'livre' ? 'u empty' : 'u'}>
              <span>{slot}U</span>
              <strong>{label}</strong>
            </div>
          )
        })}
      </div>
      <ul className="plain">
        <li>Altura usada: {used}U de 12U {used > 12 ? '— não cabe neste rack' : ''}</li>
        <li>Portas de dados: {totals.dataPorts}. Switches de 24: {totals.switchesData}</li>
        <li>Portas PoE: {totals.poePorts}. Switches PoE 16: {totals.switchesPoe}</li>
        <li>Carga PoE estimada: {poeWatts} W (15 W por AP e 8 W por câmera)</li>
        <li>Nobreak 1500 VA previsto fora do rack de parede</li>
      </ul>
    </section>
  )
}

function MaterialsPanel({ lines }: { lines: ReturnType<typeof billOfMaterials> }) {
  return (
    <section className="panel-page" data-testid="materials-panel">
      <h2>Lista de materiais</h2>
      <p>As quantidades saem do desenho. A linha de caixas é só referência de compra e não entra de novo no preço.</p>
      <table>
        <thead>
          <tr>
            <th>Categoria</th>
            <th>Item</th>
            <th>Qtd</th>
            <th>Unitário</th>
            <th>Total</th>
          </tr>
        </thead>
        <tbody>
          {lines.map((line) => (
            <tr key={line.id}>
              <td>{line.category}</td>
              <td>{line.description}</td>
              <td>
                {line.qty.toLocaleString('pt-BR')} {line.unit}
              </td>
              <td>{line.unitPrice ? money(line.unitPrice) : '—'}</td>
              <td>{money(line.qty * line.unitPrice)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}

function BudgetPanel({
  project,
  budget,
  onChange,
}: {
  project: Project
  budget: ReturnType<typeof budgetOf>
  onChange: (patch: Partial<Project>) => void
}) {
  return (
    <section className="panel-page budget" data-testid="budget-panel">
      <div>
        <h2>Orçamento</h2>
        <label>
          Acréscimo (%)
          <input
            type="number"
            value={project.markupPct}
            onChange={(event) => onChange({ markupPct: Number(event.target.value) })}
          />
        </label>
        <label>
          Impostos (%)
          <input
            type="number"
            value={project.taxPct}
            onChange={(event) => onChange({ taxPct: Number(event.target.value) })}
          />
        </label>
        <label>
          Mão de obra por ponto
          <input
            type="number"
            value={project.laborPerPoint}
            onChange={(event) => onChange({ laborPerPoint: Number(event.target.value) })}
          />
        </label>
        <label>
          Mão de obra por rack
          <input
            type="number"
            value={project.laborPerRack}
            onChange={(event) => onChange({ laborPerRack: Number(event.target.value) })}
          />
        </label>
        <label>
          Deslocamento
          <input
            type="number"
            value={project.travel}
            onChange={(event) => onChange({ travel: Number(event.target.value) })}
          />
        </label>
        <h3>Tabela de preços</h3>
        {(
          [
            ['cablePerM', 'Cabo por metro'],
            ['keystone', 'Keystone'],
            ['patchCord', 'Patch cord'],
            ['accessPoint', 'Access point'],
            ['camera', 'Câmera'],
            ['switchPoe16', 'Switch PoE'],
            ['switch24', 'Switch 24'],
          ] as const
        ).map(([key, label]) => (
          <label key={key}>
            {label}
            <input
              type="number"
              value={project.prices[key]}
              onChange={(event) =>
                onChange({ prices: { ...project.prices, [key]: Number(event.target.value) } })
              }
            />
          </label>
        ))}
      </div>
      <div className="totals-card">
        <p>Materiais {money(budget.materials)}</p>
        <p>Mão de obra e deslocamento {money(budget.labor)}</p>
        <p>Custo {money(budget.cost)}</p>
        <p>Acréscimo {money(budget.markupValue)}</p>
        <p>Impostos {money(budget.taxValue)}</p>
        <p className="sale">Preço de venda {money(budget.sale)}</p>
        <p>Margem real {budget.marginPct.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%</p>
        <p className="fine">Custo, acréscimo e margem ficam só nesta tela. O cliente vê o preço de venda.</p>
      </div>
    </section>
  )
}

function TopologyPanel({
  project,
  ports,
  totals,
}: {
  project: Project
  ports: ReturnType<typeof portMap>
  totals: ReturnType<typeof summarize>
}) {
  return (
    <section className="panel-page" data-testid="topology-panel">
      <h2>Topologia e mapa de portas</h2>
      <div className="topo">
        <div>Internet</div>
        <div>Rack principal</div>
        <div>{totals.switchesData} switch de dados</div>
        <div>{totals.switchesPoe} switch PoE para APs e câmeras</div>
        <div>{totals.points} pontos</div>
      </div>
      <table>
        <thead>
          <tr>
            <th>Ponto</th>
            <th>Pavimento</th>
            <th>Patch panel</th>
            <th>Switch</th>
          </tr>
        </thead>
        <tbody>
          {ports.map((row) => (
            <tr key={row.itemId}>
              <td>
                {row.label} · {KIND_LABEL[row.kind]}
              </td>
              <td>{row.floorName}</td>
              <td>
                {row.panel} porta {row.panelPorts}
              </td>
              <td>
                {row.switchName} porta {row.switchPorts}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="fine">{project.proposalNote}</p>
    </section>
  )
}

function ProposalEditor({
  project,
  sale,
  url,
  onChange,
}: {
  project: Project
  sale: number
  url: string
  onChange: (patch: Partial<Project>) => void
}) {
  return (
    <section className="panel-page" data-testid="proposal-editor">
      <h2>Proposta para o cliente</h2>
      <label>
        Empresa
        <input
          value={project.company.name}
          onChange={(event) => onChange({ company: { ...project.company, name: event.target.value } })}
        />
      </label>
      <label>
        Telefone
        <input
          value={project.company.phone}
          onChange={(event) => onChange({ company: { ...project.company, phone: event.target.value } })}
        />
      </label>
      <label>
        E-mail
        <input
          value={project.company.email}
          onChange={(event) => onChange({ company: { ...project.company, email: event.target.value } })}
        />
      </label>
      <label>
        Texto da proposta
        <textarea
          value={project.proposalNote}
          onChange={(event) => onChange({ proposalNote: event.target.value })}
        />
      </label>
      <p>Preço de venda: {money(sale)}</p>
      <p>
        Link da proposta:{' '}
        <a href={url} data-testid="proposal-link">
          {url}
        </a>
      </p>
      <button
        type="button"
        onClick={() => {
          void navigator.clipboard.writeText(url)
        }}
      >
        Copiar link
      </button>
      <button type="button" className="ghost" onClick={() => window.print()}>
        Imprimir relatório
      </button>
      {project.approval ? (
        <p data-testid="approval-status">
          {project.approval.status === 'approved' ? 'Aprovada' : 'Ajuste pedido'} por {project.approval.name} em{' '}
          {new Date(project.approval.at).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })}
          {project.approval.note ? ` — ${project.approval.note}` : ''}
        </p>
      ) : (
        <p>Ainda sem resposta do cliente.</p>
      )}
      <p className="fine">O link abre neste navegador, onde o projeto fica salvo.</p>
    </section>
  )
}
