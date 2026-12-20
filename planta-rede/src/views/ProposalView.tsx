import { useState } from 'react'
import { PlanCanvas } from '../components/PlanCanvas'
import { budgetOf, meters, money, summarize } from '../lib/calc'
import type { Project } from '../types'

interface Props {
  project: Project
  onChange: (project: Project) => void
}

export function ProposalView({ project, onChange }: Props) {
  const totals = summarize(project)
  const budget = budgetOf(project)
  const floor = project.floors[0]
  const [name, setName] = useState('')
  const [note, setNote] = useState('')

  function respond(status: 'approved' | 'changes') {
    if (!name.trim()) return
    onChange({
      ...project,
      approval: {
        name: name.trim(),
        at: new Date().toISOString(),
        status,
        note: note.trim(),
      },
    })
  }

  return (
    <main className="proposal" data-testid="proposal-view">
      <header>
        <p className="eyebrow">{project.company.name}</p>
        <h1>{project.name}</h1>
        <p>
          {project.client}
          {project.address ? ` · ${project.address}` : ''}
        </p>
      </header>
      {floor ? (
        <PlanCanvas
          project={project}
          floor={floor}
          tool="select"
          selectedId={null}
          showWifi={false}
          showCameras
          draft={[]}
          onCanvasClick={() => undefined}
          onDragItem={() => undefined}
          onSelect={() => undefined}
        />
      ) : null}
      <section className="proposal-grid">
        <div>
          <h2>Escopo</h2>
          <ul>
            <li>{totals.points} pontos de rede</li>
            <li>{totals.ports} portas</li>
            <li>{totals.accessPoints} access points</li>
            <li>{totals.cameras} câmeras</li>
            <li>{meters(totals.cableM)} de cabo {project.cableCategory}</li>
            {totals.conduitM > 0 ? <li>{meters(totals.conduitM)} de eletroduto</li> : null}
            {totals.trayM > 0 ? <li>{meters(totals.trayM)} de eletrocalha</li> : null}
            <li>{totals.racks || 1} rack</li>
          </ul>
          <p>{project.proposalNote}</p>
        </div>
        <div className="totals-card">
          <p className="sale">{money(budget.sale)}</p>
          <p>Validade: {project.company.validityDays} dias</p>
          {project.company.phone ? <p>{project.company.phone}</p> : null}
          {project.company.email ? <p>{project.company.email}</p> : null}
        </div>
      </section>
      {project.approval ? (
        <p className="approval" data-testid="proposal-approval">
          {project.approval.status === 'approved' ? 'Proposta aprovada' : 'Ajuste solicitado'} por {project.approval.name}{' '}
          em {new Date(project.approval.at).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })}.
        </p>
      ) : (
        <form
          className="approval-form"
          onSubmit={(event) => {
            event.preventDefault()
            respond('approved')
          }}
        >
          <label>
            Seu nome
            <input data-testid="approval-name" value={name} onChange={(event) => setName(event.target.value)} />
          </label>
          <label>
            Observação
            <input value={note} onChange={(event) => setNote(event.target.value)} />
          </label>
          <button type="submit" data-testid="approve-proposal">
            Aprovar proposta
          </button>
          <button type="button" className="ghost" onClick={() => respond('changes')}>
            Pedir ajuste
          </button>
        </form>
      )}
    </main>
  )
}
