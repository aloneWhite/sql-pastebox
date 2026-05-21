import { isParseError } from '../parser'
import { parseExplainInput } from './parseInput'
import {
  analyzeExplainRow,
  planStepSummaryFinding,
  sortFindings,
  type ExplainColumnMap,
} from './rules'
import type { ExplainPlanResult, Finding } from './types'

function normalizeHeader(header: string): string {
  return header.trim().toLowerCase()
}

function buildColumnMap(headers: string[]): ExplainColumnMap {
  const map: ExplainColumnMap = {}
  headers.forEach((h, i) => {
    map[normalizeHeader(h)] = i
  })
  return map
}

function isClassicExplainHeaders(cols: ExplainColumnMap): boolean {
  return cols.type !== undefined && (cols.table !== undefined || cols.extra !== undefined)
}

function collectRiskyRowIndexes(findings: Finding[]): number[] {
  const set = new Set<number>()
  for (const f of findings) {
    if (f.rowIndex === undefined) continue
    if (f.severity === 'warning' || f.severity === 'error') {
      set.add(f.rowIndex)
    }
  }
  return [...set].sort((a, b) => a - b)
}

export function analyzeExplainPlan(text: string): ExplainPlanResult {
  const trimmed = text.trim()
  if (!trimmed) {
    return { ok: false, error: { key: 'errors.explain.empty' } }
  }

  const parsed = parseExplainInput(trimmed)
  if (isParseError(parsed)) {
    return { ok: false, error: { key: parsed.key, params: parsed.params } }
  }

  if (parsed.rows.length === 0) {
    return { ok: false, error: { key: 'errors.explain.noRows' } }
  }

  const cols = buildColumnMap(parsed.headers)
  if (!isClassicExplainHeaders(cols)) {
    return { ok: false, error: { key: 'errors.explain.badHeaders' } }
  }

  const findings: Finding[] = []
  for (let i = 0; i < parsed.rows.length; i++) {
    findings.push(...analyzeExplainRow(parsed.rows[i], i, cols))
  }

  if (parsed.rows.length > 1) {
    findings.push(planStepSummaryFinding(parsed.rows.length))
  }

  const sorted = sortFindings(findings)

  return {
    ok: true,
    parsed,
    findings: sorted,
    riskyRowIndexes: collectRiskyRowIndexes(sorted),
  }
}
