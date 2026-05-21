export type SqlLinesOptions = {
  useDoubleQuotes: boolean
  removeDuplicates: boolean
  removeEmpty: boolean
}

export type SqlLinesResult = {
  /** IN ('a', 'b', ...) 子句 */
  inClause: string
  /** 拼接模板后的完整 SQL；无模板时与 inClause 相同 */
  sql: string
  itemCount: number
  inputLineCount: number
  merged: boolean
}

export const DEFAULT_SQL_TEMPLATE = `SELECT * FROM demo_table WHERE code IN () AND status = '1';`

/** 将生成的 IN 子句填入 SQL 模板中的 in () 占位符 */
export function mergeInIntoSql(template: string, inClause: string): string {
  const trimmedTemplate = template.trim()
  if (!trimmedTemplate) {
    return inClause
  }
  if (!inClause.trim()) {
    return trimmedTemplate
  }

  const merged = trimmedTemplate.replace(/\bin\s*\(\s*\)/gi, inClause)
  return merged
}

export function convertToSqlIn(
  input: string,
  options: SqlLinesOptions,
  sqlTemplate = '',
): SqlLinesResult {
  const inputLineCount = input ? input.split('\n').length : 0
  const hasTemplate = sqlTemplate.trim().length > 0

  if (!input.trim()) {
    const sql = hasTemplate ? mergeInIntoSql(sqlTemplate, '') : ''
    return { inClause: '', sql, itemCount: 0, inputLineCount, merged: hasTemplate }
  }

  let processedLines = input.split('\n').map((line) => {
    const val = line.trim()
    if (options.removeEmpty && val === '') {
      return null
    }
    return val
  }).filter((line): line is string => line !== null)

  if (options.removeDuplicates) {
    processedLines = [...new Set(processedLines)]
  }

  const quote = options.useDoubleQuotes ? '"' : "'"
  const sqlValues = processedLines.map((val) => `${quote}${val}${quote}`).join(', ')
  const inClause = `IN (${sqlValues})`
  const merged = hasTemplate
  const sql = merged ? mergeInIntoSql(sqlTemplate, inClause) : inClause

  return {
    inClause,
    sql,
    itemCount: processedLines.length,
    inputLineCount,
    merged,
  }
}
