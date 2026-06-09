import { columnLetterToIndex } from './columns'

/** Marker for a literal SQL empty string `''` (written as `''''` in templates). */
const LITERAL_EMPTY_MARKER = '\uE000'

export function normalizeTemplatePlaceholders(template: string): string {
  return template.replace(/''''/g, LITERAL_EMPTY_MARKER)
}

export function restoreLiteralEmptyStrings(text: string): string {
  return text.split(LITERAL_EMPTY_MARKER).join("''")
}

/** Template token for a literal SQL empty string; outputs `''` after generation. */
export const LITERAL_EMPTY_TEMPLATE = "''''"

const ESCAPED_LITERAL_EMPTY_GUARD = '\uE001'

/** Replace every `''` placeholder token with literal `''''` (existing `''''` unchanged). */
export function escapeAllTemplateEmptyStrings(template: string): string {
  const guarded = template.replace(/''''/g, ESCAPED_LITERAL_EMPTY_GUARD)
  const escaped = guarded.replace(/''/g, LITERAL_EMPTY_TEMPLATE)
  return escaped.replace(new RegExp(ESCAPED_LITERAL_EMPTY_GUARD, 'g'), LITERAL_EMPTY_TEMPLATE)
}

export function countPlaceholders(template: string): number {
  const prepared = normalizeTemplatePlaceholders(template)
  return (prepared.match(/''/g) || []).length
}

export function hasColumnRefs(template: string): boolean {
  return /&&[A-Z]+/.test(template)
}

export function getColumnRefLetters(template: string): string[] {
  const letters: string[] = []
  const pattern = /&&([A-Z]+)/g
  let match = pattern.exec(template)
  while (match) {
    if (!letters.includes(match[1])) {
      letters.push(match[1])
    }
    match = pattern.exec(template)
  }
  return letters
}

export type TemplateSegment =
  | { type: 'text'; value: string }
  | { type: 'empty' }
  | { type: 'columnRef'; letter: string }

export function parseTemplateSegments(template: string): TemplateSegment[] {
  const prepared = normalizeTemplatePlaceholders(template)
  const segments: TemplateSegment[] = []
  const pattern = /''|&&([A-Z]+)/g
  let lastIndex = 0
  let match = pattern.exec(prepared)

  while (match) {
    if (match.index > lastIndex) {
      segments.push({ type: 'text', value: prepared.slice(lastIndex, match.index) })
    }
    if (match[0] === "''") {
      segments.push({ type: 'empty' })
    } else {
      segments.push({ type: 'columnRef', letter: match[1] })
    }
    lastIndex = match.index + match[0].length
    match = pattern.exec(prepared)
  }

  if (lastIndex < prepared.length) {
    segments.push({ type: 'text', value: prepared.slice(lastIndex) })
  }

  return segments
}

function sqlEscape(value: unknown): string {
  if (value == null) {
    return ''
  }
  return String(value).replace(/'/g, "''")
}

export function fillSql(template: string, values: unknown[]): string {
  const prepared = normalizeTemplatePlaceholders(template)
  let index = 0
  const filled = prepared.replace(/''/g, () => {
    const escaped = sqlEscape(values[index])
    index += 1
    return `'${escaped}'`
  })
  return restoreLiteralEmptyStrings(filled)
}

export type FillSqlRowError = { kind: 'invalidColumnRef'; letter: string }

export function fillSqlRow(
  template: string,
  row: string[],
  emptyValues: unknown[],
): string | FillSqlRowError {
  const segments = parseTemplateSegments(template)
  let emptyIndex = 0
  let result = ''

  for (const segment of segments) {
    if (segment.type === 'text') {
      result += restoreLiteralEmptyStrings(segment.value)
      continue
    }

    if (segment.type === 'columnRef') {
      const columnIndex = columnLetterToIndex(segment.letter)
      if (columnIndex < 0 || columnIndex >= row.length) {
        return { kind: 'invalidColumnRef', letter: segment.letter }
      }
      result += sqlEscape(row[columnIndex] ?? '')
      continue
    }

    const escaped = sqlEscape(emptyValues[emptyIndex])
    emptyIndex += 1
    result += `'${escaped}'`
  }

  return result
}

function escapeExcelLiteral(value: string): string {
  return value.replace(/"/g, '""')
}

export type FormulaCellRef =
  | { type: 'column'; letter: string }
  | { type: 'sequence'; start: string }

/** Build an Excel CONCAT-style formula for one data row (e.g. row 2). */
export function buildExcelFormula(
  template: string,
  emptyRefs: FormulaCellRef[],
  dataRow: number,
): string {
  const segments = parseTemplateSegments(template)
  let emptyIndex = 0
  let formula = '="'

  for (const segment of segments) {
    if (segment.type === 'text') {
      formula += escapeExcelLiteral(restoreLiteralEmptyStrings(segment.value))
      continue
    }

    if (segment.type === 'columnRef') {
      formula += `"&${segment.letter}${dataRow}&"`
      continue
    }

    const ref = emptyRefs[emptyIndex]
    emptyIndex += 1
    if (!ref) {
      return ''
    }
    if (ref.type === 'column') {
      formula += `"&${ref.letter}${dataRow}&"`
    } else {
      formula += `"&(${ref.start}+ROW()-${dataRow})&"`
    }
  }

  formula += '"'
  return formula
}
