export interface ParseResult {
  headers: string[]
  rows: string[][]
  format: 'table' | 'tsv' | 'vertical'
}

export interface ParseError {
  key: string
  params?: Record<string, string | number>
}

const META_LINE =
  /^(mysql>|Empty set|\(\d+ rows? in set|\(\d+ row affected|Query OK|\d+ row in set)/i
const ROW_COUNT_LINE = /^\d+ rows? in set/i
const SEPARATOR_LINE = /^\+[-+]+\+$/
const TABLE_ROW_LINE = /^\|.*\|$/

function isMetaLine(line: string): boolean {
  const trimmed = line.trim()
  if (!trimmed) return false
  if (META_LINE.test(trimmed)) return true
  if (ROW_COUNT_LINE.test(trimmed)) return true
  if (/^Bye$/i.test(trimmed)) return true
  return false
}

function parseTableFormat(lines: string[]): ParseResult | null {
  const tableLines = lines.filter((line) => TABLE_ROW_LINE.test(line.trim()))
  if (tableLines.length < 2) return null

  const parseRow = (line: string): string[] =>
    line
      .trim()
      .slice(1, -1)
      .split('|')
      .map((cell) => cell.trim())

  const headers = parseRow(tableLines[0])
  const rows = tableLines.slice(1).map(parseRow)

  if (headers.length === 0) return null

  return { headers, rows, format: 'table' }
}

function parseTsvFormat(lines: string[]): ParseResult | null {
  const dataLines = lines.filter((line) => {
    const trimmed = line.trim()
    if (!trimmed) return false
    if (isMetaLine(trimmed)) return false
    if (SEPARATOR_LINE.test(trimmed)) return false
    if (TABLE_ROW_LINE.test(trimmed)) return false
    return true
  })

  if (dataLines.length < 2) return null

  const splitLine = (line: string): string[] => {
    if (line.includes('\t')) return line.split('\t')
    // batch mode with multiple spaces as delimiter (less common)
    return line.split(/\t+|\s{2,}/)
  }

  const headers = splitLine(dataLines[0])
  const rows = dataLines.slice(1).map(splitLine)

  if (headers.length < 2) return null

  const columnCount = headers.length
  const validRows = rows.filter((row) => row.length === columnCount)
  if (validRows.length === 0) return null

  return { headers, rows: validRows, format: 'tsv' }
}

function parseVerticalFormat(text: string): ParseResult | null {
  const blocks = text.split(/\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*\*/).map((b) => b.trim()).filter(Boolean)
  if (blocks.length < 2) return null

  const fieldPattern = /^([^:]+):\s*(.*)$/
  const allKeys = new Set<string>()
  const records: Record<string, string>[] = []

  for (const block of blocks) {
    const record: Record<string, string> = {}
    for (const line of block.split('\n')) {
      const trimmed = line.trim()
      if (!trimmed || isMetaLine(trimmed)) continue
      const match = trimmed.match(fieldPattern)
      if (match) {
        const key = match[1].trim()
        const value = match[2].trim()
        allKeys.add(key)
        record[key] = value
      }
    }
    if (Object.keys(record).length > 0) records.push(record)
  }

  if (records.length === 0) return null

  const headers = Array.from(allKeys)
  const rows = records.map((record) => headers.map((h) => record[h] ?? ''))

  return { headers, rows, format: 'vertical' }
}

export function parseMysqlOutput(text: string): ParseResult | ParseError {
  const trimmed = text.trim()
  if (!trimmed) {
    return { key: 'errors.parser.empty' }
  }

  const lines = trimmed.split(/\r?\n/)

  const tableResult = parseTableFormat(lines)
  if (tableResult && tableResult.rows.length > 0) {
    return tableResult
  }

  const tsvResult = parseTsvFormat(lines)
  if (tsvResult && tsvResult.rows.length > 0) {
    return tsvResult
  }

  const verticalResult = parseVerticalFormat(trimmed)
  if (verticalResult && verticalResult.rows.length > 0) {
    return verticalResult
  }

  return { key: 'errors.parser.unknownFormat' }
}

export function isParseError(result: ParseResult | ParseError): result is ParseError {
  return 'key' in result && !('headers' in result)
}
