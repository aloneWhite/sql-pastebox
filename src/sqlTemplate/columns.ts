export function normalizeKey(value: string): string {
  return String(value || '')
    .trim()
    .replace(/[`'"]/g, '')
    .replace(/[\s_\-./]/g, '')
    .toLowerCase()
}

function sanitizeSqlIdentifier(value: string): string {
  return value.trim().replace(/^[`'[]+|[`'"\]]+$/g, '')
}

export function targetAliases(target: string): string[] {
  const normalized = normalizeKey(target)
  const aliases = [target]

  if (
    normalized.includes('projectnumber') ||
    normalized.includes('projectno') ||
    normalized.includes('projectcode')
  ) {
    aliases.push(
      'projectNumber',
      'project_number',
      'project_no',
      'projectCode',
      'project_code',
      'bizCode',
      'biz_code',
    )
  }

  if (normalized.includes('projectid') || normalized === 'id' || normalized.endsWith('id')) {
    aliases.push('ID', 'id', 'projectId', 'project_id')
  }

  return [...new Set(aliases.map(normalizeKey))]
}

export function getPlaceholderTargets(template: string): string[] {
  const targets: string[] = []
  const pattern = /([a-zA-Z_][\w.]*)\s*=\s*''/g
  let match = pattern.exec(template)

  while (match) {
    const parts = match[1].split('.')
    targets.push(parts[parts.length - 1])
    match = pattern.exec(template)
  }

  return targets
}

export function buildHeaderOrder(headers: string[], template: string): number[] | null {
  const targets = getPlaceholderTargets(template)
  if (!targets.length) {
    return null
  }

  const normalizedHeaders = headers.map(normalizeKey)
  const order = targets.map((target) => {
    const aliases = targetAliases(target)
    return normalizedHeaders.findIndex((header) => aliases.includes(header))
  })

  return order.every((index) => index !== -1) ? order : null
}

export function columnIndexToLetter(index: number): string {
  let n = index + 1
  let letters = ''
  while (n > 0) {
    const remainder = (n - 1) % 26
    letters = String.fromCharCode(65 + remainder) + letters
    n = Math.floor((n - 1) / 26)
  }
  return letters
}

export function columnLetterToIndex(letters: string): number {
  let index = 0
  for (let i = 0; i < letters.length; i += 1) {
    index = index * 26 + (letters.charCodeAt(i) - 64)
  }
  return index - 1
}

export function getInsertColumnNames(template: string): string[] {
  const match = template.match(/\(\s*([^()]+)\s*\)\s*values?\s*\(/i)
  if (!match) {
    return []
  }
  return match[1]
    .split(',')
    .map((part) => sanitizeSqlIdentifier(part))
    .filter(Boolean)
}

export function getTemplateFieldNames(template: string, placeholderCount: number): string[] {
  const fromEquals = getPlaceholderTargets(template)
  if (fromEquals.length >= placeholderCount) {
    return fromEquals.slice(0, placeholderCount)
  }

  const fromInsert = getInsertColumnNames(template)
  if (fromInsert.length >= placeholderCount) {
    return fromInsert.slice(0, placeholderCount)
  }

  if (fromEquals.length > 0) {
    return [
      ...fromEquals,
      ...Array.from({ length: placeholderCount - fromEquals.length }, (_, index) => {
        return `col${fromEquals.length + index + 1}`
      }),
    ]
  }

  return Array.from({ length: placeholderCount }, (_, index) => `col${index + 1}`)
}

export function buildSyntheticColumnLetters(rowCount: number): string[] {
  return Array.from({ length: rowCount }, (_, index) => columnIndexToLetter(index))
}

export function positionalColumnOrder(placeholderCount: number): number[] {
  return Array.from({ length: placeholderCount }, (_, index) => index)
}

/** Column order index for placeholders filled by auto-increment instead of Excel cells. */
export const AUTO_INCREMENT_COLUMN = -1

export function resolveAutoIncrementIndices(
  input: string,
  fieldNames: string[],
): Set<number> {
  const indices = new Set<number>()
  const tokens = input
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean)

  for (const token of tokens) {
    const indexMatch = token.match(/^#?(\d+)$/)
    if (indexMatch) {
      const index = Number.parseInt(indexMatch[1], 10) - 1
      if (index >= 0 && index < fieldNames.length) {
        indices.add(index)
      }
      continue
    }

    const normalizedToken = normalizeKey(token)
    fieldNames.forEach((name, index) => {
      if (targetAliases(name).includes(normalizedToken) || normalizeKey(name) === normalizedToken) {
        indices.add(index)
      }
    })
  }

  return indices
}

export function buildColumnOrder(
  headers: string[] | null,
  template: string,
  autoIncrementIndices: ReadonlySet<number>,
  placeholderCount: number,
): number[] | null {
  if (placeholderCount === 0) {
    return []
  }

  const targets = getTemplateFieldNames(template, placeholderCount)
  const order: number[] = []
  let nextPositional = 0

  for (let placeholderIndex = 0; placeholderIndex < targets.length; placeholderIndex += 1) {
    if (autoIncrementIndices.has(placeholderIndex)) {
      order.push(AUTO_INCREMENT_COLUMN)
      continue
    }

    const target = targets[placeholderIndex]
    const syntheticField = /^col\d+$/i.test(target)

    if (headers) {
      if (syntheticField) {
        order.push(nextPositional)
        nextPositional += 1
        continue
      }
      const normalizedHeaders = headers.map(normalizeKey)
      const aliases = targetAliases(target)
      const index = normalizedHeaders.findIndex((header) => aliases.includes(header))
      if (index === -1) {
        return null
      }
      order.push(index)
    } else {
      order.push(nextPositional)
      nextPositional += 1
    }
  }

  return order
}
