import type { I18nErrorPayload } from '../i18n/errors'
import { parsePastedTable } from '../sqlTemplate/parseTable'
import {
  generateSequenceValues,
  parseSequenceStart,
  parseSequenceStep,
} from './autoIncrement'

export type SequenceColumnPosition = 'first' | 'last'

export type MergeSequenceResult = {
  output: string
  rowCount: number
  columnCount: number
  errors: I18nErrorPayload[]
}

export const DEFAULT_SEQUENCE_DATA = `A-001
A-002`

export const DEFAULT_SEQUENCE_START = '1001'
export const DEFAULT_SEQUENCE_STEP = '1'
export const DEFAULT_SEQUENCE_COLUMN = 'id'
/** Row count when existing data is empty and row count field is left blank */
export const DEFAULT_SEQUENCE_ONLY_ROWS = 10

function formatTsvRow(cells: string[]): string {
  return cells.join('\t')
}

function mergeRow(
  sequenceValue: string,
  dataRow: string[],
  position: SequenceColumnPosition,
): string[] {
  return position === 'first' ? [sequenceValue, ...dataRow] : [...dataRow, sequenceValue]
}

function maxColumnCount(rows: string[][]): number {
  return rows.reduce((max, row) => Math.max(max, row.length), 0)
}

function resolveRowCount(
  dataRowCount: number,
  explicitRowCount: number | undefined,
): number {
  if (dataRowCount > 0) {
    return explicitRowCount && explicitRowCount > 0 ? explicitRowCount : dataRowCount
  }
  if (explicitRowCount && explicitRowCount > 0) {
    return explicitRowCount
  }
  return DEFAULT_SEQUENCE_ONLY_ROWS
}

export function mergeSequenceWithData(options: {
  dataInput: string
  hasHeader: boolean
  start: string
  step?: string
  rowCount?: number
  columnName: string
  position: SequenceColumnPosition
}): MergeSequenceResult {
  const errors: I18nErrorPayload[] = []
  const start = parseSequenceStart(options.start)
  const step = parseSequenceStep(options.step)

  if (start === null) {
    errors.push({ key: 'errors.seqGen.invalidStart' })
  }
  if (step === null) {
    errors.push({ key: 'errors.seqGen.invalidStep' })
  }

  const columnName = options.columnName.trim() || DEFAULT_SEQUENCE_COLUMN

  if (errors.length || start === null || step === null) {
    return { output: '', rowCount: 0, columnCount: 0, errors }
  }

  const parsed = options.dataInput.trim()
    ? parsePastedTable(options.dataInput, {
        hasHeader: options.hasHeader,
        placeholderCount: 1,
        template: '',
      })
    : null

  const dataRows = parsed?.rows ?? []
  const dataHeaders =
    options.hasHeader && parsed?.headers?.length ? parsed.headers : null
  const explicitRowCount =
    options.rowCount != null && options.rowCount > 0
      ? Math.floor(options.rowCount)
      : undefined
  const rowCount = resolveRowCount(dataRows.length, explicitRowCount)

  if (dataRows.length > 0 && dataRows.length !== rowCount) {
    errors.push({
      key: 'errors.seqGen.rowCountMismatch',
      params: { data: dataRows.length, count: rowCount },
    })
    return { output: '', rowCount: 0, columnCount: 0, errors }
  }

  const sequenceValues = generateSequenceValues(start, rowCount, step)
  const maxDataCols = Math.max(maxColumnCount(dataRows), dataHeaders?.length ?? 0)
  const columnCount = maxDataCols + 1

  const lines: string[] = []

  if (options.hasHeader) {
    const headerCells =
      options.position === 'first'
        ? [columnName, ...(dataHeaders ?? [])]
        : [...(dataHeaders ?? []), columnName]
    lines.push(formatTsvRow(headerCells))
  }

  for (let index = 0; index < rowCount; index += 1) {
    const dataRow = dataRows[index] ?? Array.from({ length: maxDataCols }, () => '')
    lines.push(formatTsvRow(mergeRow(sequenceValues[index], dataRow, options.position)))
  }

  return {
    output: lines.join('\n'),
    rowCount,
    columnCount,
    errors,
  }
}

export function buildSequenceDownloadName(): string {
  const now = new Date()
  const pad = (value: number) => String(value).padStart(2, '0')
  const stamp =
    [now.getFullYear(), pad(now.getMonth() + 1), pad(now.getDate())].join('') +
    '-' +
    [pad(now.getHours()), pad(now.getMinutes()), pad(now.getSeconds())].join('')
  return `sequence-table-${stamp}.txt`
}
