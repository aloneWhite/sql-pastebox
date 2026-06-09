import { getI18nPayload, localizedError, type I18nErrorPayload } from '../i18n/errors'
import { buildHeaderOrder } from '../sqlTemplate/columns'
import { countPlaceholders, fillSql } from '../sqlTemplate/fill'

export type ExtractTable = {
  headers: string[]
  rows: string[][]
}

export type GenerateResult = {
  sqlList: string[]
  errors: I18nErrorPayload[]
  jsonCount: number
  placeholderCount: number
  extractTable: ExtractTable
}

const EMPTY_EXTRACT_TABLE: ExtractTable = { headers: [], rows: [] }

export const PATH_EXAMPLE = 'records.id, records.item.code'

export const DEFAULT_JSON = `{
  "records": [
    {
      "id": "1",
      "item": {
        "code": "A-001"
      }
    },
    {
      "id": "2",
      "item": {
        "code": "A-002"
      }
    }
  ]
}`

export const DEFAULT_SQL_TEMPLATE =
  "update demo_table set code = '' where id = '';"

export function parseJsonInput(raw: string): unknown[] {
  const text = raw.trim()
  if (!text) {
    return []
  }

  try {
    const parsed = JSON.parse(text) as unknown
    return Array.isArray(parsed) ? parsed : [parsed]
  } catch {
    const lineItems = text
      .split(/\n+/)
      .map((line) => line.trim())
      .filter(Boolean)

    if (lineItems.length > 1) {
      try {
        return lineItems.map((line) => JSON.parse(line) as unknown)
      } catch {
        return parseMultipleJsonValues(text)
      }
    }

    return parseMultipleJsonValues(text)
  }
}

function parseMultipleJsonValues(text: string): unknown[] {
  const values: unknown[] = []
  let start = -1
  let depth = 0
  let inString = false
  let escaped = false

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index]

    if (start === -1) {
      if (/\s/.test(char)) {
        continue
      }
      if (char !== '{' && char !== '[') {
        throw localizedError('errors.sqlExtract.jsonCharInvalid', { index: index + 1 })
      }
      start = index
    }

    if (inString) {
      if (escaped) {
        escaped = false
      } else if (char === '\\') {
        escaped = true
      } else if (char === '"') {
        inString = false
      }
      continue
    }

    if (char === '"') {
      inString = true
      continue
    }

    if (char === '{' || char === '[') {
      depth += 1
      continue
    }

    if (char === '}' || char === ']') {
      depth -= 1
      if (depth < 0) {
        throw localizedError('errors.sqlExtract.jsonExtraBrace', { index: index + 1 })
      }
      if (depth === 0) {
        const block = text.slice(start, index + 1)
        try {
          const parsed = JSON.parse(block) as unknown
          if (Array.isArray(parsed)) {
            values.push(...parsed)
          } else {
            values.push(parsed)
          }
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error)
          throw localizedError('errors.sqlExtract.jsonSegment', {
            segment: values.length + 1,
            message,
          })
        }
        start = -1
      }
    }
  }

  if (inString || depth !== 0 || start !== -1) {
    throw localizedError('errors.sqlExtract.jsonUnclosed')
  }

  if (!values.length) {
    throw localizedError('errors.sqlExtract.jsonInvalid')
  }

  return values
}

function splitPathList(input: string): string[] {
  return input
    .split(',')
    .map((path) => path.trim())
    .filter(Boolean)
}

function splitPathSegments(path: string): string[] {
  return path
    .replace(/\[(\d+)\]/g, '.$1')
    .split('.')
    .filter((segment) => segment !== '')
}

function getByPath(item: unknown, path: string): unknown {
  const segments = splitPathSegments(path)

  function descend(current: unknown, index: number): unknown {
    if (index >= segments.length) {
      return current
    }
    if (current == null) {
      return undefined
    }

    const key = segments[index]

    if (Array.isArray(current)) {
      if (/^\d+$/.test(key)) {
        return descend(current[Number(key)], index + 1)
      }
      const mapped = current.map((element) => descend(element, index))
      if (mapped.every((value) => value === undefined)) {
        return undefined
      }
      return mapped
    }

    if (typeof current === 'object') {
      const next = (current as Record<string, unknown>)[key]
      if (next == null) {
        return undefined
      }
      if (Array.isArray(next) && index < segments.length - 1) {
        const nextKey = segments[index + 1]
        if (/^\d+$/.test(nextKey)) {
          return descend(next, index + 1)
        }
        return next.map((element) => descend(element, index + 1))
      }
      return descend(next, index + 1)
    }

    return undefined
  }

  return descend(item, 0)
}

type Extractor = (item: unknown) => unknown

function buildExtractor(queryInput: string): Extractor {
  const paths = splitPathList(queryInput)
  if (!paths.length) {
    throw localizedError('errors.sqlExtract.emptyPaths')
  }
  return (item) => paths.map((path) => getByPath(item, path))
}

function normalizeCell(value: unknown): string {
  return String(value == null ? '' : value).trim()
}

export function formatExtractCell(value: unknown): string {
  if (value == null) {
    return ''
  }
  if (typeof value === 'object') {
    return JSON.stringify(value)
  }
  return String(value).trim()
}

function resolveTableHeaders(paths: string[], columnCount: number): string[] {
  if (columnCount === paths.length) {
    return paths
  }
  if (paths.length === 1) {
    return Array.from({ length: columnCount }, (_, index) =>
      columnCount === 1 ? paths[0] : `${paths[0]}[${index}]`,
    )
  }
  return Array.from({ length: columnCount }, (_, index) => paths[index] ?? `col${index + 1}`)
}

export function buildExtractTableTsv(table: ExtractTable): string {
  if (!table.rows.length) {
    return ''
  }
  const headerLine = table.headers.join('\t')
  const body = table.rows.map((row) => row.join('\t')).join('\n')
  return headerLine ? `${headerLine}\n${body}` : body
}

function splitDelimitedLine(line: string, delimiter: string): string[] {
  return line.split(delimiter).map(normalizeCell)
}

function parseDelimitedRows(
  value: string,
  placeholderTotal: number,
  template: string,
): string[][] | null {
  const text = String(value || '').trim()
  if (!text) {
    return null
  }

  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)

  const delimiter = text.includes('\t') ? '\t' : ','
  if (lines.length < 1 || !lines.some((line) => line.includes(delimiter))) {
    return null
  }

  const parsedRows = lines.map((line) => splitDelimitedLine(line, delimiter))
  const headerOrder = buildHeaderOrder(parsedRows[0], template)
  if (headerOrder) {
    return parsedRows.slice(1).map((row) => headerOrder.map((index) => row[index]))
  }

  return parsedRows.filter((row) => row.length === placeholderTotal)
}

function expandExtractedValues(
  values: unknown[],
  placeholderTotal: number,
  template: string,
): unknown[][] {
  if (!values.length) {
    return []
  }

  if (values.length === 1) {
    const only = values[0]
    if (typeof only === 'string') {
      const delimitedRows = parseDelimitedRows(only, placeholderTotal, template)
      if (delimitedRows) {
        return delimitedRows
      }
    }

    if (Array.isArray(only) && only.length > 0) {
      if (only.every((row) => row && typeof row === 'object' && !Array.isArray(row))) {
        const keys = Object.keys(only[0] as object)
        return (only as Record<string, unknown>[]).map((row) =>
          keys.map((key) => row[key]),
        )
      }

      if (only.every((row) => row == null || typeof row !== 'object')) {
        return only.map((scalar) => [scalar])
      }
    }
  }

  const columns = values.map((value) => (Array.isArray(value) ? value : [value]))
  const rowCount = columns[0]?.length ?? 0
  if (!rowCount) {
    return []
  }

  for (const column of columns) {
    if (column.length !== rowCount) {
      throw localizedError('errors.sqlExtract.arrayLengthMismatch', {
        lengths: columns.map((col) => col.length).join(', '),
      })
    }
  }

  return Array.from({ length: rowCount }, (_, rowIndex) =>
    columns.map((column) => column[rowIndex]),
  )
}

function normalizeRows(
  value: unknown,
  placeholderTotal: number,
  template: string,
): unknown[][] {
  const delimitedRows =
    typeof value === 'string' ? parseDelimitedRows(value, placeholderTotal, template) : null

  if (delimitedRows) {
    return delimitedRows
  }

  if (Array.isArray(value)) {
    return expandExtractedValues(value, placeholderTotal, template)
  }

  if (value && typeof value === 'object') {
    return [Object.values(value as object)]
  }

  return [[value]]
}

export { countPlaceholders } from '../sqlTemplate/fill'

export function generateSql(options: {
  jsonInput: string
  queryInput: string
  sqlTemplate: string
}): GenerateResult {
  const errors: I18nErrorPayload[] = []
  let items: unknown[] = []
  let templatePlaceholderCount = 0

  try {
    items = parseJsonInput(options.jsonInput)
  } catch (error) {
    errors.push(getI18nPayload(error))
  }

  const template = options.sqlTemplate.trim()
  templatePlaceholderCount = countPlaceholders(template)
  if (!template) {
    errors.push({ key: 'errors.sqlExtract.emptyTemplate' })
  } else if (!templatePlaceholderCount) {
    errors.push({ key: 'errors.sqlExtract.noPlaceholders' })
  }

  let extractor: Extractor | null = null
  try {
    extractor = buildExtractor(options.queryInput)
  } catch (error) {
    errors.push(getI18nPayload(error))
  }

  if (errors.length || !extractor) {
    return {
      sqlList: [],
      errors,
      jsonCount: items.length,
      placeholderCount: templatePlaceholderCount,
      extractTable: EMPTY_EXTRACT_TABLE,
    }
  }

  const paths = splitPathList(options.queryInput)
  const extract = extractor
  const sqlList: string[] = []
  const extractTable: ExtractTable = { headers: [], rows: [] }

  items.forEach((item, itemIndex) => {
    try {
      const rows = normalizeRows(extract(item), templatePlaceholderCount, template)
      rows.forEach((values, rowIndex) => {
        const cells = values.map((value) => formatExtractCell(value))
        if (!extractTable.headers.length && cells.length > 0) {
          extractTable.headers = resolveTableHeaders(paths, cells.length)
        }
        extractTable.rows.push(cells)

        if (values.length !== templatePlaceholderCount) {
          errors.push({
            key: 'errors.sqlExtract.extractRowMismatch',
            params: {
              item: itemIndex + 1,
              row: rowIndex + 1,
              got: values.length,
              expected: templatePlaceholderCount,
            },
          })
          return
        }
        const missingIndex = values.findIndex((value) => value === undefined)
        if (missingIndex !== -1) {
          errors.push({
            key: 'errors.sqlExtract.extractUndefined',
            params: {
              item: itemIndex + 1,
              row: rowIndex + 1,
              col: missingIndex + 1,
            },
          })
          return
        }
        sqlList.push(fillSql(template, values))
      })
    } catch (error) {
      errors.push(getI18nPayload(error))
    }
  })

  return {
    sqlList,
    errors,
    jsonCount: items.length,
    placeholderCount: templatePlaceholderCount,
    extractTable,
  }
}

export function buildDownloadName(): string {
  const now = new Date()
  const pad = (value: number) => String(value).padStart(2, '0')
  const stamp =
    [now.getFullYear(), pad(now.getMonth() + 1), pad(now.getDate())].join('') +
    '-' +
    [pad(now.getHours()), pad(now.getMinutes()), pad(now.getSeconds())].join('')
  return `sql-output-${stamp}.txt`
}
