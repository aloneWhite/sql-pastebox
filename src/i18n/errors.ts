export type I18nErrorPayload = {
  key: string
  params?: Record<string, string | number>
}

export class LocalizedError extends Error {
  readonly payload: I18nErrorPayload

  constructor(payload: I18nErrorPayload) {
    super(payload.key)
    this.name = 'LocalizedError'
    this.payload = payload
  }
}

export function localizedError(
  key: string,
  params?: Record<string, string | number>,
): LocalizedError {
  return new LocalizedError({ key, params })
}

export function getI18nPayload(err: unknown): I18nErrorPayload {
  if (err instanceof LocalizedError) return err.payload
  if (err instanceof Error && err.message.startsWith('errors.')) {
    return { key: err.message }
  }
  return { key: 'errors.unknown', params: { message: String(err) } }
}
