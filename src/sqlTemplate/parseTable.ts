import {
  buildHeaderOrder,
  buildSyntheticColumnLetters,
  positionalColumnOrder,
} from './columns'

function normalizeCell(value: unknown): string {
  return String(value == null ? '' : value).trim()
}

function splitDelimitedLine(line: string, delimiter: string): string[] {
  return line.split(delimiter).map(normalizeCell)
}

export type ParsedTable = {
  headers: string[] | null
  rows: string[][]
  delimiter: '\t' | ','
  columnOrder: number[]
}

export function parsePastedTable(
  text: string,
  options: {
    hasHeader: boolean
    placeholderCount: number
    template: string
  },
): ParsedTable | null {
  const trimmed = text.trim()
  if (!trimmed) {
    return null
  }

  const lines = trimmed
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)

  const delimiter = trimmed.includes('\t') ? '\t' : ','
  const hasDelimiter = lines.some((line) => line.includes(delimiter))

  if (!lines.length) {
    return null
  }

  if (!hasDelimiter) {
    if (options.hasHeader && lines.length >= 2) {
      return {
        headers: [lines[0]],
        rows: lines.slice(1).map((line) => [normalizeCell(line)]),
        delimiter: '\t',
        columnOrder: [],
      }
    }
    if (!options.hasHeader && lines.length >= 1) {
      return {
        headers: null,
        rows: lines.map((line) => [normalizeCell(line)]),
        delimiter: '\t',
        columnOrder: [],
      }
    }
    return null
  }

  const parsedRows = lines.map((line) => splitDelimitedLine(line, delimiter))
  const placeholderCount = options.placeholderCount

  if (options.hasHeader && parsedRows.length >= 1) {
    const headers = parsedRows[0]
    const dataRows = parsedRows.slice(1)
    const headerOrder = buildHeaderOrder(headers, options.template)
    const columnOrder =
      headerOrder ??
      (headers.length >= placeholderCount ? positionalColumnOrder(placeholderCount) : null)

    if (!columnOrder || !dataRows.length) {
      return headers.length
        ? { headers, rows: dataRows, delimiter, columnOrder: columnOrder ?? [] }
        : null
    }

    return { headers, rows: dataRows, delimiter, columnOrder }
  }

  const columnOrder = positionalColumnOrder(placeholderCount)
  return {
    headers: null,
    rows: parsedRows,
    delimiter,
    columnOrder,
  }
}

export type TablePreview = {
  /** Column letters for SQL template refs: &&A, &&B, … */
  columnLetters: string[]
  /** Original header cell text when first row is treated as header */
  headerLabels: string[] | null
  rows: string[][]
}

function maxColumnCount(rows: string[][]): number {
  return rows.reduce((max, row) => Math.max(max, row.length), 0)
}

function padRows(rows: string[][], columnCount: number): string[][] {
  return rows.map((row) => {
    const cells = row.slice(0, columnCount)
    while (cells.length < columnCount) {
      cells.push('')
    }
    return cells
  })
}

/** Parse pasted TSV/CSV for UI preview; column letters are always A, B, C… for && refs */
export function parseTableForPreview(text: string, hasHeader: boolean): TablePreview | null {
  const parsed = parsePastedTable(text, {
    hasHeader,
    placeholderCount: 1,
    template: '',
  })

  if (!parsed) {
    return null
  }

  const dataRows = parsed.rows
  if (!dataRows.length && !(hasHeader && parsed.headers?.length)) {
    return null
  }

  const columnCount = Math.max(
    hasHeader && parsed.headers ? parsed.headers.length : 0,
    maxColumnCount(dataRows),
  )

  if (columnCount === 0) {
    return null
  }

  const columnLetters = buildSyntheticColumnLetters(columnCount)
  let headerLabels: string[] | null = null

  if (hasHeader && parsed.headers?.length) {
    headerLabels = parsed.headers.slice(0, columnCount)
    while (headerLabels.length < columnCount) {
      headerLabels.push('')
    }
  }

  return {
    columnLetters,
    headerLabels,
    rows: padRows(dataRows, columnCount),
  }
}
