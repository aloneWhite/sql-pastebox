import type { TFunction } from 'i18next'
import type { I18nErrorPayload } from './errors'

export function formatI18nError(t: TFunction, error: I18nErrorPayload): string {
  return t(error.key, error.params)
}
