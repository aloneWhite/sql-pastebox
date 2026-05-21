import type { I18nErrorPayload } from '../i18n/errors'
import type { ParseResult } from '../parser'

export type FindingSeverity = 'error' | 'warning' | 'info'

export interface Finding {
  severity: FindingSeverity
  rowIndex?: number
  messageKey: string
  messageParams?: Record<string, string | number>
  suggestionKey?: string
  suggestionParams?: Record<string, string | number>
}

export type ExplainPlanSuccess = {
  ok: true
  parsed: ParseResult
  findings: Finding[]
  riskyRowIndexes: number[]
}

export type ExplainPlanFailure = {
  ok: false
  error: I18nErrorPayload
}

export type ExplainPlanResult = ExplainPlanSuccess | ExplainPlanFailure
