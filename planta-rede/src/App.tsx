import { useEffect, useMemo, useState } from 'react'
import { createBlankProject, createClinicProject } from './data/sample'
import { deleteProject, loadProjects, upsertProject } from './lib/storage'
import type { Project } from './types'
import { EditorView } from './views/EditorView'
import { HomeView } from './views/HomeView'
import { ProposalView } from './views/ProposalView'
import { ToolsView } from './views/ToolsView'
import './index.css'

type Route =
  | { name: 'home' }
  | { name: 'tools' }
  | { name: 'project'; id: string }
  | { name: 'proposal'; id: string }

function readRoute(): Route {
  const hash = location.hash.replace(/^#/, '')
  const parts = hash.split('/').filter(Boolean)
  if (parts[0] === 'ferramentas') return { name: 'tools' }
  if (parts[0] === 'projeto' && parts[1]) return { name: 'project', id: parts[1] }
  if (parts[0] === 'proposta' && parts[1]) return { name: 'proposal', id: parts[1] }
  return { name: 'home' }
}

export default function App() {
  const [route, setRoute] = useState<Route>(() => readRoute())
  const [projects, setProjects] = useState<Project[]>(() => loadProjects())

  useEffect(() => {
    const onHash = () => setRoute(readRoute())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  const current = useMemo(() => {
    if (route.name !== 'project' && route.name !== 'proposal') return null
    return projects.find((project) => project.id === route.id) ?? null
  }, [projects, route])

  function go(hash: string) {
    location.hash = hash
  }

  function save(project: Project) {
    setProjects(upsertProject(project))
  }

  if (route.name === 'tools') {
    return <ToolsView onBack={() => go('/')} />
  }

  if (route.name === 'proposal') {
    if (!current) {
      return (
        <main className="home">
          <h1>Proposta não encontrada</h1>
          <p>Abra o link no mesmo navegador em que o projeto foi salvo.</p>
          <button type="button" onClick={() => go('/')}>
            Ir para os projetos
          </button>
        </main>
      )
    }
    return <ProposalView project={current} onChange={save} />
  }

  if (route.name === 'project') {
    if (!current) {
      return (
        <main className="home">
          <h1>Projeto não encontrado</h1>
          <button type="button" onClick={() => go('/')}>
            Voltar
          </button>
        </main>
      )
    }
    return <EditorView project={current} onChange={save} onBack={() => go('/')} />
  }

  return (
    <HomeView
      projects={projects}
      onOpen={(id) => go(`/projeto/${id}`)}
      onTools={() => go('/ferramentas')}
      onSample={() => {
        const existing = projects.find((project) => project.name === 'Clínica Horizonte')
        const fresh = createClinicProject()
        const project =
          existing && (existing.floors[0]?.conduits?.length ?? 0) > 0
            ? existing
            : existing
              ? { ...fresh, id: existing.id, createdAt: existing.createdAt }
              : fresh
        if (!existing || project !== existing) save(project)
        go(`/projeto/${project.id}`)
      }}
      onCreate={(name, client) => {
        const project = createBlankProject(name, client)
        save(project)
        go(`/projeto/${project.id}`)
      }}
      onDelete={(id) => setProjects(deleteProject(id))}
    />
  )
}
