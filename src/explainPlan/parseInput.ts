import {
  isParseError,
  parseMysqlOutput,
  type ParseError,
  type ParseResult,
} from '../parser'

export const HEADERS_12 = [
  'id',
  'select_type',
  'table',
  'partitions',
  'type',
  'possible_keys',
  'key',
  'key_len',
  'ref',
  'rows',
  'filtered',
  'Extra',
] as const

export const HEADERS_11 = [
  'id',
  'select_type',
  'table',
  'partitions',
  'type',
  'possible_keys',
  'key',
  'key_len',
  'ref',
  'rows',
  'Extra',
] as const

export const HEADERS_10 = [
  'id',
  'select_type',
  'table',
  'type',
  'possible_keys',
  'key',
  'key_len',
  'ref',
  'rows',
  'Extra',
] as const

const SELECT_TYPE_RE =
  /^(SIMPLE|PRIMARY|DERIVED|SUBQUERY|UNION|UNION RESULT|DEPENDENT|UNCACHEABLE SUBQUERY|NULL)$/i
const ACCESS_TYPE_RE = /^(ALL|index|range|ref|eq_ref|const|system|NULL)$/i

const TABLE_ROW_LINE = /^\|.*\|$/
const SEPARATOR_LINE = /^\+[-+]+\+$/

function splitDataLine(line: string): string[] {
  if (line.includes('\t')) {
    return line.split('\t').map((cell) => cell.trim())
  }
  return line.split(/\s{2,}/).map((cell) => cell.trim())
}

function trimTrailingEmpty(fields: string[]): string[] {
  const row = [...fields]
  while (row.length > 0 && row[row.length - 1] === '') {
    row.pop()
  }
  return row
}

function accessTypeIndex(fields: string[]): number {
  for (const idx of [4, 3]) {
    const value = fields[idx]?.trim() ?? ''
    if (ACCESS_TYPE_RE.test(value)) return idx
  }
  return -1
}

export function looksLikeExplainRow(fields: string[]): boolean {
  if (fields.length < 10) return false
  if (!/^\d+$/.test(fields[0]?.trim() ?? '')) return false
  if (!SELECT_TYPE_RE.test(fields[1]?.trim() ?? '')) return false
  return accessTypeIndex(fields) >= 0
}

export function headersForExplainRow(fields: string[]): readonly string[] | null {
  const typeIdx = accessTypeIndex(fields)
  if (typeIdx === 4) {
    return fields.length >= 12 ? HEADERS_12 : HEADERS_11
  }
  if (typeIdx === 3) {
    return HEADERS_10
  }
  return null
}

function padRow(fields: string[], columnCount: number): string[] {
  const row = [...fields]
  while (row.length < columnCount) row.push('')
  return row.slice(0, columnCount)
}

function buildParseResult(rows: string[][]): ParseResult | null {
  const candidates = rows.map(trimTrailingEmpty).filter(looksLikeExplainRow)
  if (candidates.length === 0) return null

  const headers = headersForExplainRow(candidates[0])
  if (!headers) return null

  return {
    headers: [...headers],
    rows: candidates.map((row) => padRow(row, headers.length)),
    format: 'tsv',
  }
}

/** 无表头：仅 Tab（或宽空格）分隔的计划行 */
export function parseHeaderlessExplain(text: string): ParseResult | null {
  const lines = text
    .trim()
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)

  if (lines.length === 0) return null
  if (lines.some((line) => TABLE_ROW_LINE.test(line) || SEPARATOR_LINE.test(line))) {
    return null
  }

  const rawRows = lines.map(splitDataLine)
  const explainLike = rawRows.filter(looksLikeExplainRow)
  if (explainLike.length === 0) return null
  if (explainLike.length < rawRows.length) return null

  return buildParseResult(rawRows)
}

function isClassicExplainHeaders(headers: string[]): boolean {
  const normalized = new Set(headers.map((h) => h.trim().toLowerCase()))
  return normalized.has('type') && (normalized.has('table') || normalized.has('extra'))
}

/** 经典 EXPLAIN：完整 CLI 输出，或仅计划行（无列名） */
export function parseExplainInput(text: string): ParseResult | ParseError {
  const trimmed = text.trim()
  if (!trimmed) {
    return { key: 'errors.explain.empty' }
  }

  const mysql = parseMysqlOutput(trimmed)
  if (!isParseError(mysql)) {
    if (isClassicExplainHeaders(mysql.headers)) {
      return mysql
    }
    if (looksLikeExplainRow(mysql.headers)) {
      const merged = buildParseResult([mysql.headers, ...mysql.rows])
      if (merged) return merged
    }
  }

  const headerless = parseHeaderlessExplain(trimmed)
  if (headerless) return headerless

  if (!isParseError(mysql)) {
    return mysql
  }

  return { key: 'errors.explain.unrecognized' }
}
