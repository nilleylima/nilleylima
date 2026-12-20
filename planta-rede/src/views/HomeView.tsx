import { useState } from 'react'
import { money, summarize, budgetOf } from '../lib/calc'
import type { Project } from '../types'

interface Props {
  projects: Project[]
  onOpen: (id: string) => void
  onSample: () => void
  onCreate: (name: string, client: string) => void
  onDelete: (id: string) => void
  onTools: () => void
}

export function HomeView({ projects, onOpen, onSample, onCreate, onDelete, onTools }: Props) {
  const [name, setName] = useState('')
  const [client, setClient] = useState('')

  return (
    <main className="home">
      <header className="hero">
        <p className="eyebrow">Pré-projeto de rede, Wi-Fi e CFTV</p>
        <h1>Da planta baixa ao orçamento, no navegador.</h1>
        <p>
          Envie a planta, marque a escala, posicione pontos, câmeras e access points. O cabo, o rack, a lista de
          materiais e a proposta saem do mesmo desenho.
        </p>
        <div className="hero-actions">
          <button type="button" data-testid="open-sample" onClick={onSample}>
            Abrir exemplo da clínica
          </button>
          <button type="button" className="ghost" data-testid="open-tools" onClick={onTools}>
            Contas rápidas
          </button>
        </div>
      </header>

      <section className="create-card">
        <h2>Novo projeto</h2>
        <form
          onSubmit={(event) => {
            event.preventDefault()
            if (!name.trim()) return
            onCreate(name.trim(), client.trim())
            setName('')
            setClient('')
          }}
        >
          <label>
            Nome do projeto
            <input data-testid="new-name" value={name} onChange={(event) => setName(event.target.value)} />
          </label>
          <label>
            Cliente
            <input data-testid="new-client" value={client} onChange={(event) => setClient(event.target.value)} />
          </label>
          <button type="submit" data-testid="create-project">
            Criar projeto
          </button>
        </form>
      </section>

      <section>
        <h2>Projetos neste navegador</h2>
        {projects.length === 0 ? (
          <p>Nenhum projeto salvo ainda. Abra o exemplo para ver planta, Wi-Fi, rack e proposta.</p>
        ) : (
          <ul className="project-list">
            {projects.map((project) => {
              const totals = summarize(project)
              const budget = budgetOf(project)
              return (
                <li key={project.id}>
                  <button type="button" className="project-open" onClick={() => onOpen(project.id)}>
                    <strong>{project.name}</strong>
                    <span>
                      {project.client || 'Sem cliente'} · {totals.points} pontos · {money(budget.sale)}
                    </span>
                  </button>
                  <button type="button" className="ghost" onClick={() => onDelete(project.id)}>
                    Excluir
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </section>
      <p className="fine">
        Pré-projeto para orçar e vender. Rotas e quantidades devem ser confirmadas em vistoria. Os projetos ficam salvos
        neste navegador.
      </p>
    </main>
  )
}
