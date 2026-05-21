import { getI18nPayload, localizedError, type I18nErrorPayload } from '../i18n/errors'

export type ConvertResult =
  | { ok: true; json: string; object: Record<string, unknown>; fieldCount: number }
  | { ok: false; error: I18nErrorPayload }

const KEY_PATTERN = /^[a-zA-Z_$][\w.$-]*$/

/** 将「字段名 / : / 值」分行或 key: value 混排文本规范为逐行 key: value */
export function normalizeLooseKvInput(text: string): string {
  return text
    .replace(/\r\n/g, '\n')
    .replace(/\n\s*:\s*\n/g, ': ')
    .replace(/\n\s*:\s+/g, ': ')
    .split('\n')
    .map((line) => line.trim())
    .filter((line, index, arr) => {
      if (line !== '') return true
      return index > 0 && index < arr.length - 1
    })
    .join('\n')
}

function parseScalar(raw: string): unknown {
  const value = raw.trim()
  if (!value) {
    return ''
  }
  if (value === 'null') {
    return null
  }
  if (value === 'true') {
    return true
  }
  if (value === 'false') {
    return false
  }

  if (
    (value.startsWith('"') && value.endsWith('"')) ||
    (value.startsWith("'") && value.endsWith("'"))
  ) {
    try {
      return JSON.parse(value.replace(/'/g, '"'))
    } catch {
      return value.slice(1, -1)
    }
  }

  if (/^-?\d+(?:\.\d+)?$/.test(value)) {
    return Number(value)
  }

  return value
}

function isKeyLine(line: string): boolean {
  return KEY_PATTERN.test(line) && !line.includes(':')
}

function parseNormalizedLines(text: string): Record<string, unknown> {
  const lines = text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0)

  const object: Record<string, unknown> = {}
  let index = 0

  while (index < lines.length) {
    const line = lines[index]

    const inlineColon = line.indexOf(':')
    if (inlineColon > 0) {
      const key = line.slice(0, inlineColon).trim()
      const rest = line.slice(inlineColon + 1).trim()

      if (!KEY_PATTERN.test(key)) {
        throw localizedError('errors.kvToJson.invalidKey', {
          line: index + 1,
          key,
        })
      }

      if (rest) {
        object[key] = parseScalar(rest)
        index += 1
        continue
      }

      index += 1
      if (index >= lines.length) {
        throw localizedError('errors.kvToJson.missingValue', { key })
      }
      object[key] = parseScalar(lines[index])
      index += 1
      continue
    }

    if (!isKeyLine(line)) {
      throw localizedError('errors.kvToJson.unrecognizedLine', {
        line: index + 1,
        text: line,
      })
    }

    const key = line
    index += 1

    if (index < lines.length && lines[index] === ':') {
      index += 1
    }

    if (index >= lines.length) {
      throw localizedError('errors.kvToJson.missingValue', { key })
    }

    object[key] = parseScalar(lines[index])
    index += 1
  }

  return object
}

export function convertLooseKvToJson(text: string): ConvertResult {
  const trimmed = text.trim()
  if (!trimmed) {
    return { ok: false, error: { key: 'errors.kvToJson.empty' } }
  }

  try {
    const asJson = JSON.parse(trimmed)
    if (asJson && typeof asJson === 'object' && !Array.isArray(asJson)) {
      const json = JSON.stringify(asJson, null, 2)
      return {
        ok: true,
        json,
        object: asJson as Record<string, unknown>,
        fieldCount: Object.keys(asJson).length,
      }
    }
  } catch {
    // 非标准 JSON，继续按松散 KV 解析
  }

  try {
    const normalized = normalizeLooseKvInput(trimmed)
    const object = parseNormalizedLines(normalized)
    const fieldCount = Object.keys(object).length

    if (fieldCount === 0) {
      return { ok: false, error: { key: 'errors.kvToJson.noFields' } }
    }

    return {
      ok: true,
      json: JSON.stringify(object, null, 2),
      object,
      fieldCount,
    }
  } catch (error) {
    return { ok: false, error: getI18nPayload(error) }
  }
}

export const DEFAULT_LOOSE_KV_EXAMPLE = `userName
:
"Alice"
recordId
:
"00000000-0000-4000-8000-000000000001"
statusCode
:
"0"
remark
:
null
label
:
"sample"
`

export const LOOSE_KV_PLACEHOLDER = `粘贴类似以下格式的文本：

userName
:
"Alice"
recordId
:
"00000000-0000-4000-8000-000000000001"
statusCode
:
"0"`
