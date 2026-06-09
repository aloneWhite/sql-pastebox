import type { I18nErrorPayload } from '../i18n/errors'
import {
  parseSequenceStart,
  sequenceValueAt,
} from '../sequenceGen/autoIncrement'
import {
  AUTO_INCREMENT_COLUMN,
  buildColumnOrder,
  buildSyntheticColumnLetters,
  columnIndexToLetter,
  getTemplateFieldNames,
  resolveAutoIncrementIndices,
} from '../sqlTemplate/columns'
import {
  buildExcelFormula,
  countPlaceholders,
  fillSqlRow,
  getColumnRefLetters,
  type FormulaCellRef,
} from '../sqlTemplate/fill'
import { parsePastedTable } from '../sqlTemplate/parseTable'

export type ColumnMapping = {
  fieldName: string
  source: 'column' | 'autoIncrement' | 'columnRef'
  columnIndex?: number
  columnLabel: string
  columnLetter?: string
  autoStart?: string
}

export type ExcelSqlResult = {
  sqlList: string[]
  excelFormula: string
  columnMappings: ColumnMapping[]
  tableColumns: string[]
  errors: I18nErrorPayload[]
  dataRowCount: number
  placeholderCount: number
  columnRefCount: number
  formulaRow: number
}

export const DEFAULT_EXCEL_TABLE = `A-001
A-002`

export const DEFAULT_SQL_TEMPLATE =
  "insert into demo_table (id, code) values ('', '');"

export const DEFAULT_AUTO_INCREMENT_FIELDS = 'id'
export const DEFAULT_AUTO_INCREMENT_START = '1001'

export function parseAutoIncrementFields(
  input: string,
  template: string,
  placeholderCount: number,
): Set<number> {
  const fieldNames = getTemplateFieldNames(template, placeholderCount)
  return resolveAutoIncrementIndices(input, fieldNames)
}

export function resolveFormulaRow(hasHeader: boolean, override?: number): number {
  if (override != null && override > 0) {
    return Math.floor(override)
  }
  return hasHeader ? 2 : 1
}

function maxColumnCount(rows: string[][]): number {
  return rows.reduce((max, row) => Math.max(max, row.length), 0)
}

function buildColumnMappings(
  template: string,
  columnOrder: number[],
  displayHeaders: string[] | null,
  autoIncrementStart: bigint,
): ColumnMapping[] {
  const mappings: ColumnMapping[] = []
  const startText = autoIncrementStart.toString()

  for (const letter of getColumnRefLetters(template)) {
    mappings.push({
      fieldName: `&&${letter}`,
      source: 'columnRef',
      columnLabel: letter,
      columnLetter: letter,
    })
  }

  const fieldNames = getTemplateFieldNames(template, columnOrder.length)
  columnOrder.forEach((columnIndex, placeholderIndex) => {
    const fieldName = fieldNames[placeholderIndex] ?? `col${placeholderIndex + 1}`
    if (columnIndex === AUTO_INCREMENT_COLUMN) {
      mappings.push({
        fieldName,
        source: 'autoIncrement',
        columnLabel: startText,
        autoStart: startText,
      })
      return
    }

    mappings.push({
      fieldName,
      source: 'column',
      columnIndex,
      columnLabel: displayHeaders?.[columnIndex] ?? columnIndexToLetter(columnIndex),
      columnLetter: columnIndexToLetter(columnIndex),
    })
  })

  return mappings
}

function resolveRowValues(
  row: string[],
  columnOrder: number[],
  rowIndex: number,
  autoIncrementStart: bigint,
): string[] {
  return columnOrder.map((columnIndex) => {
    if (columnIndex === AUTO_INCREMENT_COLUMN) {
      return sequenceValueAt(autoIncrementStart, rowIndex, 1n)
    }
    return row[columnIndex] ?? ''
  })
}

function buildFormulaRefsFromOrder(
  columnOrder: number[],
  autoIncrementStart: bigint,
): FormulaCellRef[] {
  const startText = autoIncrementStart.toString()
  return columnOrder.map((columnIndex) => {
    if (columnIndex === AUTO_INCREMENT_COLUMN) {
      return { type: 'sequence', start: startText }
    }
    return {
      type: 'column',
      letter: columnIndexToLetter(columnIndex),
    }
  })
}

export function generateExcelSql(options: {
  tableInput: string
  sqlTemplate: string
  hasHeader: boolean
  formulaRow?: number
  autoIncrementFields?: string
  autoIncrementStart?: string | number
}): ExcelSqlResult {
  const errors: I18nErrorPayload[] = []
  const template = options.sqlTemplate.trim()
  const placeholderCount = countPlaceholders(template)
  const columnRefCount = getColumnRefLetters(template).length
  const autoFields = parseAutoIncrementFields(
    options.autoIncrementFields ?? '',
    template,
    placeholderCount,
  )
  const autoIncrementStart = parseSequenceStart(options.autoIncrementStart)

  if (!template) {
    errors.push({ key: 'errors.sqlExtract.emptyTemplate' })
  } else if (
    countPlaceholders(template) === 0 &&
    getColumnRefLetters(template).length === 0
  ) {
    errors.push({ key: 'errors.excelSql.noBindings' })
  }

  if (!options.tableInput.trim()) {
    errors.push({ key: 'errors.excelSql.emptyTable' })
  }

  if (autoIncrementStart === null) {
    errors.push({ key: 'errors.excelSql.invalidAutoStart' })
  }

  const formulaRow = resolveFormulaRow(options.hasHeader, options.formulaRow)

  if (errors.length || autoIncrementStart === null) {
    return {
      sqlList: [],
      excelFormula: '',
      columnMappings: [],
      tableColumns: [],
      errors,
      dataRowCount: 0,
      placeholderCount,
      columnRefCount,
      formulaRow,
    }
  }

  const parsed = parsePastedTable(options.tableInput, {
    hasHeader: options.hasHeader,
    placeholderCount: Math.max(placeholderCount, 1),
    template,
  })

  if (!parsed || !parsed.rows.length) {
    errors.push({ key: 'errors.excelSql.emptyTable' })
    return {
      sqlList: [],
      excelFormula: '',
      columnMappings: [],
      tableColumns: [],
      errors,
      dataRowCount: 0,
      placeholderCount,
      columnRefCount,
      formulaRow,
    }
  }

  const columnCount = maxColumnCount(parsed.rows)
  const tableColumns = options.hasHeader
    ? (parsed.headers ?? buildSyntheticColumnLetters(columnCount))
    : buildSyntheticColumnLetters(columnCount)
  const displayHeaders = options.hasHeader ? parsed.headers : tableColumns
  const mappingHeaders = options.hasHeader ? parsed.headers : null

  const columnOrder =
    buildColumnOrder(mappingHeaders, template, autoFields, placeholderCount) ?? null

  if (columnOrder === null) {
    errors.push({ key: 'errors.excelSql.mapFailed' })
    return {
      sqlList: [],
      excelFormula: '',
      columnMappings: [],
      tableColumns,
      errors,
      dataRowCount: parsed.rows.length,
      placeholderCount,
      columnRefCount,
      formulaRow,
    }
  }

  const columnMappings = buildColumnMappings(
    template,
    columnOrder,
    displayHeaders,
    autoIncrementStart,
  )
  const emptyFormulaRefs = buildFormulaRefsFromOrder(columnOrder, autoIncrementStart)
  const excelFormula = buildExcelFormula(template, emptyFormulaRefs, formulaRow)

  const sqlList: string[] = []
  parsed.rows.forEach((row, rowIndex) => {
    const emptyValues = resolveRowValues(row, columnOrder, rowIndex, autoIncrementStart)
    if (emptyValues.length !== placeholderCount) {
      errors.push({
        key: 'errors.excelSql.rowMismatch',
        params: { row: rowIndex + 1, got: emptyValues.length, expected: placeholderCount },
      })
      return
    }

    const filled = fillSqlRow(template, row, emptyValues)
    if (typeof filled !== 'string') {
      errors.push({
        key: 'errors.excelSql.invalidColumnRef',
        params: { letter: filled.letter },
      })
      return
    }
    sqlList.push(filled)
  })

  return {
    sqlList,
    excelFormula,
    columnMappings,
    tableColumns,
    errors,
    dataRowCount: parsed.rows.length,
    placeholderCount,
    columnRefCount,
    formulaRow,
  }
}

export function buildDownloadName(): string {
  const now = new Date()
  const pad = (value: number) => String(value).padStart(2, '0')
  const stamp =
    [now.getFullYear(), pad(now.getMonth() + 1), pad(now.getDate())].join('') +
    '-' +
    [pad(now.getHours()), pad(now.getMinutes()), pad(now.getSeconds())].join('')
  return `excel-sql-${stamp}.txt`
}
