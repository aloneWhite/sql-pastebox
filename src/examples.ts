import {
  DEFAULT_JSON,
  DEFAULT_SQL_TEMPLATE,
  FUNCTION_EXAMPLE,
  PATH_EXAMPLE,
  type QueryMode,
} from './sqlExtract/generator'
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
  FUNCTION_EXAMPLE,
  SQL_LINES_TEMPLATE,
  DEFAULT_LOOSE_KV_EXAMPLE,
}

export function sqlExtractExampleDefaults(): {
  jsonInput: string
  queryMode: QueryMode
  queryInput: string
  sqlTemplate: string
} {
  return {
    jsonInput: DEFAULT_JSON,
    queryMode: 'path',
    queryInput: PATH_EXAMPLE,
    sqlTemplate: DEFAULT_SQL_TEMPLATE,
  }
}
