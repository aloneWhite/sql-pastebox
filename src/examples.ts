import {
  DEFAULT_JSON,
  DEFAULT_SQL_TEMPLATE,
  PATH_EXAMPLE,
} from './sqlExtract/generator'
import {
  DEFAULT_AUTO_INCREMENT_FIELDS,
  DEFAULT_AUTO_INCREMENT_START,
  DEFAULT_EXCEL_TABLE,
  DEFAULT_SQL_TEMPLATE as EXCEL_SQL_TEMPLATE,
} from './excelSql/generator'
import {
  DEFAULT_SEQUENCE_COLUMN,
  DEFAULT_SEQUENCE_DATA,
  DEFAULT_SEQUENCE_ONLY_ROWS,
  DEFAULT_SEQUENCE_START,
  DEFAULT_SEQUENCE_STEP,
} from './sequenceGen/generator'
import { DEFAULT_SQL_TEMPLATE as SQL_LINES_TEMPLATE } from './sqlLines/generator'
import { DEFAULT_LOOSE_KV_EXAMPLE } from './kvToJson/converter'

export const MYSQL_CLI_EXAMPLE = `+----+------+--------+
| id | code | status |
+----+------+--------+
|  1 | A001 | 1      |
|  2 | A002 | 1      |
+----+------+--------+`

export const MYBATIS_LOG_EXAMPLE = `==>  Preparing: SELECT id, code FROM demo_table WHERE id = ? AND status = ?
==> Parameters: 1(Long), 1(Integer)`

export const SQL_LINES_VALUES_EXAMPLE = `A001
A002
A003`

export const EXPLAIN_PLAN_EXAMPLE = `1	SIMPLE	demo_table		ALL					1000	100.00	Using where
1	SIMPLE	demo_ref		ref	idx_demo_id	idx_demo_id	4	demo_table.id	10	100.00	`

export {
  DEFAULT_JSON,
  DEFAULT_SQL_TEMPLATE,
  PATH_EXAMPLE,
  SQL_LINES_TEMPLATE,
  DEFAULT_LOOSE_KV_EXAMPLE,
}

export function sequenceOnlyExampleDefaults(): {
  dataInput: string
  hasHeader: boolean
  start: string
  step: string
  rowCount: string
  columnName: string
  position: 'first' | 'last'
} {
  return {
    dataInput: '',
    hasHeader: false,
    start: DEFAULT_SEQUENCE_START,
    step: DEFAULT_SEQUENCE_STEP,
    rowCount: String(DEFAULT_SEQUENCE_ONLY_ROWS),
    columnName: DEFAULT_SEQUENCE_COLUMN,
    position: 'first',
  }
}

export function sequenceGenExampleDefaults(): {
  dataInput: string
  hasHeader: boolean
  start: string
  step: string
  columnName: string
  position: 'first' | 'last'
} {
  return {
    dataInput: DEFAULT_SEQUENCE_DATA,
    hasHeader: false,
    start: DEFAULT_SEQUENCE_START,
    step: DEFAULT_SEQUENCE_STEP,
    columnName: DEFAULT_SEQUENCE_COLUMN,
    position: 'first',
  }
}

export function excelSqlExampleDefaults(): {
  tableInput: string
  sqlTemplate: string
  hasHeader: boolean
  autoIncrementFields: string
  autoIncrementStart: string
} {
  return {
    tableInput: DEFAULT_EXCEL_TABLE,
    sqlTemplate: EXCEL_SQL_TEMPLATE,
    hasHeader: false,
    autoIncrementFields: DEFAULT_AUTO_INCREMENT_FIELDS,
    autoIncrementStart: DEFAULT_AUTO_INCREMENT_START,
  }
}

export function sqlExtractExampleDefaults(): {
  jsonInput: string
  queryInput: string
  sqlTemplate: string
} {
  return {
    jsonInput: DEFAULT_JSON,
    queryInput: PATH_EXAMPLE,
    sqlTemplate: DEFAULT_SQL_TEMPLATE,
  }
}
