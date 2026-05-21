import i18n from '../i18n'
import type { Finding } from './types'

export const ROWS_WARN_THRESHOLD = 10_000
export const ROWS_SMALL_THRESHOLD = 100

export type ExplainColumnMap = Record<string, number>

function cell(row: string[], cols: ExplainColumnMap, name: string): string {
  const idx = cols[name]
  if (idx === undefined) return ''
  return (row[idx] ?? '').trim()
}

export function isNullish(value: string): boolean {
  const t = value.trim().toUpperCase()
  return t === '' || t === 'NULL'
}

function parseRowsNumber(value: string): number | null {
  const n = Number.parseInt(value.replace(/,/g, ''), 10)
  return Number.isFinite(n) ? n : null
}

function extraContains(extra: string, phrase: string): boolean {
  return extra.toLowerCase().includes(phrase.toLowerCase())
}

function formatRowLabel(table: string, rowIndex: number): string {
  return table
    ? i18n.t('explain.rowLabel.table', { name: table })
    : i18n.t('explain.rowLabel.line', { num: rowIndex + 1 })
}

export function analyzeExplainRow(
  row: string[],
  rowIndex: number,
  cols: ExplainColumnMap,
): Finding[] {
  const findings: Finding[] = []
  const accessType = cell(row, cols, 'type')
  const table = cell(row, cols, 'table')
  const possibleKeys = cell(row, cols, 'possible_keys')
  const key = cell(row, cols, 'key')
  const rowsVal = cell(row, cols, 'rows')
  const extra = cell(row, cols, 'extra')
  const selectType = cell(row, cols, 'select_type')

  const rowLabel = formatRowLabel(table, rowIndex)
  const rowsNum = parseRowsNumber(rowsVal)
  const smallScan = rowsNum !== null && rowsNum <= ROWS_SMALL_THRESHOLD

  let skippedIndexHints = false

  if (accessType.toUpperCase() === 'ALL') {
    if (smallScan) {
      skippedIndexHints = true
    } else {
      findings.push({
        severity: 'warning',
        rowIndex,
        messageKey: 'explain.finding.allScan',
        messageParams: { rowLabel },
        suggestionKey: 'explain.finding.allScanSuggest',
      })
    }
  }

  if (isNullish(key) && !isNullish(possibleKeys)) {
    if (smallScan) {
      skippedIndexHints = true
    } else {
      findings.push({
        severity: 'info',
        rowIndex,
        messageKey: 'explain.finding.keyUnused',
        messageParams: { rowLabel },
        suggestionKey: 'explain.finding.keyUnusedSuggest',
      })
    }
  }

  if (isNullish(key) && isNullish(possibleKeys)) {
    if (smallScan) {
      skippedIndexHints = true
    } else {
      findings.push({
        severity: 'warning',
        rowIndex,
        messageKey: 'explain.finding.noIndex',
        messageParams: { rowLabel },
        suggestionKey: 'explain.finding.noIndexSuggest',
      })
    }
  }

  if (skippedIndexHints && rowsNum !== null) {
    findings.push({
      severity: 'info',
      rowIndex,
      messageKey: 'explain.finding.smallScanSkip',
      messageParams: { rowLabel, rows: rowsNum.toLocaleString() },
    })
  }

  if (rowsNum !== null && rowsNum >= ROWS_WARN_THRESHOLD) {
    findings.push({
      severity: 'warning',
      rowIndex,
      messageKey: 'explain.finding.rowsHigh',
      messageParams: { rowLabel, rows: rowsNum.toLocaleString() },
      suggestionKey: 'explain.finding.rowsHighSuggest',
    })
  }

  if (extraContains(extra, 'Using filesort')) {
    findings.push({
      severity: 'warning',
      rowIndex,
      messageKey: 'explain.finding.filesort',
      messageParams: { rowLabel },
      suggestionKey: 'explain.finding.filesortSuggest',
    })
  }

  if (extraContains(extra, 'Using temporary')) {
    findings.push({
      severity: 'warning',
      rowIndex,
      messageKey: 'explain.finding.temporary',
      messageParams: { rowLabel },
      suggestionKey: 'explain.finding.temporarySuggest',
    })
  }

  if (extraContains(extra, 'Using index')) {
    findings.push({
      severity: 'info',
      rowIndex,
      messageKey: 'explain.finding.usingIndex',
      messageParams: { rowLabel },
    })
  }

  const st = selectType.toUpperCase()
  if (st === 'DERIVED' || st === 'SUBQUERY') {
    findings.push({
      severity: 'info',
      rowIndex,
      messageKey: 'explain.finding.derived',
      messageParams: { rowLabel, selectType },
      suggestionKey: 'explain.finding.derivedSuggest',
    })
  }

  return findings
}

const SEVERITY_ORDER: Record<Finding['severity'], number> = {
  error: 0,
  warning: 1,
  info: 2,
}

export function isPlanStepSummary(finding: Finding): boolean {
  return finding.rowIndex === undefined && finding.messageKey === 'explain.summary.steps'
}

export function planStepSummaryFinding(rowCount: number): Finding {
  return {
    severity: 'info',
    messageKey: 'explain.summary.steps',
    messageParams: { count: rowCount },
  }
}

export function sortFindings(findings: Finding[]): Finding[] {
  return [...findings].sort((a, b) => {
    const aSummary = isPlanStepSummary(a)
    const bSummary = isPlanStepSummary(b)
    if (aSummary !== bSummary) return aSummary ? -1 : 1

    const d = SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity]
    if (d !== 0) return d
    return (a.rowIndex ?? -1) - (b.rowIndex ?? -1)
  })
}
