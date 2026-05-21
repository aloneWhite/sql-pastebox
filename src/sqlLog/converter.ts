import type { I18nErrorPayload } from '../i18n/errors'

export type ConvertResult =
  | { ok: true; sql: string }
  | { ok: false; error: I18nErrorPayload }

export type MybatisParameter = {
  value: string
  type: string
}

/** 需要加单引号的 JDBC / MyBatis 类型 */
const STRING_LIKE_TYPES = new Set([
  'String',
  'string',
  'Timestamp',
  'timestamp',
  'Date',
  'date',
  'Time',
  'time',
  'LocalDateTime',
  'LocalDate',
  'LocalTime',
  'Character',
  'char',
  'Char',
  'Byte',
  'byte',
])

function extractLine(text: string, marker: string): string | null {
  const startIndex = text.indexOf(marker)
  if (startIndex === -1) {
    return null
  }

  const contentStart = startIndex + marker.length
  let endIndex = text.length

  for (let i = contentStart; i < text.length; i += 1) {
    if (text[i] === '\n' || text[i] === '\r') {
      endIndex = i
      break
    }
  }

  return text.substring(contentStart, endIndex).trim()
}

/** 按 `value(Type),` 边界解析，避免字符串值中的逗号被误切分 */
export function parseMybatisParameters(line: string): MybatisParameter[] {
  const trimmed = line.trim()
  if (!trimmed) {
    return []
  }

  const segments = trimmed.split(/\),\s*/)
  const params: MybatisParameter[] = []

  for (let i = 0; i < segments.length; i += 1) {
    let segment = segments[i].trim()
    if (!segment) {
      continue
    }

    if (i < segments.length - 1) {
      segment += ')'
    }

    const parenIndex = segment.lastIndexOf('(')
    if (parenIndex === -1) {
      continue
    }

    const value = segment.substring(0, parenIndex).trim()
    const type = segment
      .substring(parenIndex + 1)
      .replace(/\)+$/, '')
      .trim()

    if (!type) {
      continue
    }

    params.push({ value, type })
  }

  return params
}

export function isStringLikeType(type: string): boolean {
  const normalized = type.trim()
  if (!normalized) {
    return false
  }

  if (STRING_LIKE_TYPES.has(normalized)) {
    return true
  }

  return /^(VAR)?CHAR(\(\d+\))?$/i.test(normalized) || /^(N?VARCHAR|NVARCHAR2|TEXT|CLOB)/i.test(normalized)
}

function formatParameterValue(value: string, type: string): string {
  if (value === 'null' || value === 'NULL') {
    return 'null'
  }

  if (isStringLikeType(type)) {
    return `'${value.replace(/'/g, "''")}'`
  }

  return value
}

/** 将 MyBatis 日志中的 Preparing / Parameters 合并为可执行 SQL */
export function convertMybatisLog(text: string): ConvertResult {
  const trimmed = text.trim()
  if (!trimmed) {
    return { ok: false, error: { key: 'errors.sqlLog.empty' } }
  }

  const statementStr = extractLine(trimmed, 'Preparing: ')
  if (statementStr === null) {
    return { ok: false, error: { key: 'errors.sqlLog.noPreparing' } }
  }

  const parametersLine = extractLine(trimmed, 'Parameters: ')
  if (parametersLine === null) {
    return { ok: true, sql: statementStr }
  }

  let sql = statementStr
  const parameters = parseMybatisParameters(parametersLine)

  for (const { value, type } of parameters) {
    sql = sql.replace('?', formatParameterValue(value, type))
  }

  return { ok: true, sql }
}
