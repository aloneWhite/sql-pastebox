import { getI18nPayload, localizedError, type I18nErrorPayload } from '../i18n/errors'

export type QueryMode = 'path' | 'function'

export type GenerateResult = {
  sqlList: string[]
  errors: I18nErrorPayload[]
  jsonCount: number
  placeholderCount: number
}

export const FUNCTION_EXAMPLE = `function query(item) {
  return [item.item.code, item.id];
}`

export const PATH_EXAMPLE = 'item.code, id'

export const DEFAULT_JSON = `[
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
]`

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

function getByPath(item: unknown, path: string): unknown {
  const normalized = path.replace(/\[(\d+)\]/g, '.$1')
  return normalized.split('.').reduce<unknown>((current, key) => {
    if (current == null || key === '') {
      return undefined
    }
    if (typeof current === 'object' && current !== null) {
      return (current as Record<string, unknown>)[key]
    }
    return undefined
  }, item)
}

type Extractor = (item: unknown) => unknown

function buildExtractor(mode: QueryMode, queryInput: string): Extractor {
  if (mode === 'path') {
    const paths = splitPathList(queryInput)
    if (!paths.length) {
      throw localizedError('errors.sqlExtract.emptyPaths')
    }
    return (item) => paths.map((path) => getByPath(item, path))
  }

  const source = queryInput.trim()
  if (!source) {
    throw localizedError('errors.sqlExtract.emptyFunction')
  }

  let fn: unknown
  try {
    fn = new Function(`"use strict"; return (${source});`)()
  } catch {
    try {
      fn = new Function(`${source}; return query;`)()
    } catch (fallbackError) {
      const message =
        fallbackError instanceof Error ? fallbackError.message : String(fallbackError)
      throw localizedError('errors.sqlExtract.functionParse', { message })
    }
  }

  if (typeof fn !== 'function') {
    throw localizedError('errors.sqlExtract.functionMustReturnFn')
  }
  return fn as Extractor
}

function normalizeCell(value: unknown): string {
  return String(value == null ? '' : value).trim()
}

function splitDelimitedLine(line: string, delimiter: string): string[] {
  return line.split(delimiter).map(normalizeCell)
}

function normalizeKey(value: string): string {
  return String(value || '')
    .trim()
    .replace(/[\s_\-./]/g, '')
    .toLowerCase()
}

function targetAliases(target: string): string[] {
  const normalized = normalizeKey(target)
  const aliases = [target]

  if (
    normalized.includes('projectnumber') ||
    normalized.includes('projectno') ||
    normalized.includes('projectcode')
  ) {
    aliases.push(
      'projectNumber',
      'project_number',
      'project_no',
      'projectCode',
      'project_code',
      'bizCode',
      'biz_code',
    )
  }

  if (normalized.includes('projectid') || normalized === 'id' || normalized.endsWith('id')) {
    aliases.push('ID', 'id', 'projectId', 'project_id')
  }

  return [...new Set(aliases.map(normalizeKey))]
}

function getPlaceholderTargets(template: string): string[] {
  const targets: string[] = []
  const pattern = /([a-zA-Z_][\w.]*)\s*=\s*''/g
  let match = pattern.exec(template)

  while (match) {
    const parts = match[1].split('.')
    targets.push(parts[parts.length - 1])
    match = pattern.exec(template)
  }

  return targets
}

function buildHeaderOrder(headers: string[], template: string): number[] | null {
  const targets = getPlaceholderTargets(template)
  if (!targets.length) {
    return null
  }

  const normalizedHeaders = headers.map(normalizeKey)
  const order = targets.map((target) => {
    const aliases = targetAliases(target)
    return normalizedHeaders.findIndex((header) => aliases.includes(header))
  })

  return order.every((index) => index !== -1) ? order : null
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
    if (value.every((row) => Array.isArray(row))) {
      return value as unknown[][]
    }

    if (value.every((row) => row && typeof row === 'object')) {
      return value.map((row) => Object.values(row as object))
    }

    return [value]
  }

  if (value && typeof value === 'object') {
    return [Object.values(value as object)]
  }

  return [[value]]
}

function sqlEscape(value: unknown): string {
  if (value == null) {
    return ''
  }
  return String(value).replace(/'/g, "''")
}

export function countPlaceholders(template: string): number {
  return (template.match(/''/g) || []).length
}

function fillSql(template: string, values: unknown[]): string {
  let index = 0
  return template.replace(/''/g, () => {
    const escaped = sqlEscape(values[index])
    index += 1
    return `'${escaped}'`
  })
}

export function generateSql(options: {
  jsonInput: string
  queryMode: QueryMode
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
    extractor = buildExtractor(options.queryMode, options.queryInput)
  } catch (error) {
    errors.push(getI18nPayload(error))
  }

  if (errors.length || !extractor) {
    return {
      sqlList: [],
      errors,
      jsonCount: items.length,
      placeholderCount: templatePlaceholderCount,
    }
  }

  const extract = extractor
  const sqlList: string[] = []
  items.forEach((item, itemIndex) => {
    try {
      const rows = normalizeRows(extract(item), templatePlaceholderCount, template)
      rows.forEach((values, rowIndex) => {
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
