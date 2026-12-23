import { createSampleProject } from './sample'
import type { RackProject } from './types'

const KEY = 'rack-telecom-preview-v1'

export function loadProject(): RackProject {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return createSampleProject()
    const parsed = JSON.parse(raw) as RackProject
    if (!parsed || !Array.isArray(parsed.devices) || !Array.isArray(parsed.cables)) return createSampleProject()
    return parsed
  } catch {
    return createSampleProject()
  }
}

export function saveProject(project: RackProject): void {
  localStorage.setItem(KEY, JSON.stringify(project))
}
