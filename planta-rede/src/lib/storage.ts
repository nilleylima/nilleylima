import type { Project } from '../types'

const KEY = 'plantarede.projects.v1'

export function loadProjects(): Project[] {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as Project[]
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export function saveProjects(projects: Project[]): void {
  localStorage.setItem(KEY, JSON.stringify(projects))
}

export function upsertProject(project: Project): Project[] {
  const projects = loadProjects()
  const next = { ...project, updatedAt: new Date().toISOString() }
  const index = projects.findIndex((item) => item.id === project.id)
  if (index >= 0) projects[index] = next
  else projects.unshift(next)
  saveProjects(projects)
  return projects
}

export function deleteProject(id: string): Project[] {
  const projects = loadProjects().filter((item) => item.id !== id)
  saveProjects(projects)
  return projects
}

export function findProject(id: string): Project | undefined {
  return loadProjects().find((item) => item.id === id)
}
