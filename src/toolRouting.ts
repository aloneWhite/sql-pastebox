export const TOOL_IDS = [
  'mysql',
  'sql-extract',
  'seq-gen',
  'excel-sql',
  'sql-lines',
  'sql-log',
  'kv-to-json',
  'explain-plan',
] as const

export type ToolId = (typeof TOOL_IDS)[number]

const STORAGE_KEY = 'sql-pastebox-active-tool'
const DEFAULT_TOOL: ToolId = 'sql-log'

export function isToolId(value: string | null | undefined): value is ToolId {
  return value != null && (TOOL_IDS as readonly string[]).includes(value)
}

export function readToolFromUrl(): ToolId | null {
  const value = new URLSearchParams(window.location.search).get('tool')
  return isToolId(value) ? value : null
}

export function readToolFromStorage(): ToolId | null {
  try {
    const value = localStorage.getItem(STORAGE_KEY)
    return isToolId(value) ? value : null
  } catch {
    return null
  }
}

export function resolveInitialTool(): ToolId {
  return readToolFromUrl() ?? readToolFromStorage() ?? DEFAULT_TOOL
}

export function persistActiveTool(toolId: ToolId): void {
  const url = new URL(window.location.href)
  url.searchParams.set('tool', toolId)
  window.history.replaceState(null, '', url.toString())

  try {
    localStorage.setItem(STORAGE_KEY, toolId)
  } catch {
    // private mode / quota
  }
}
