const INTEGER_STRING_RE = /^\d+$/

export function parseSequenceStart(value: string | number | undefined): bigint | null {
  if (value === undefined || value === null || value === '') {
    return 1n
  }

  const text = String(value).trim()
  if (!INTEGER_STRING_RE.test(text)) {
    return null
  }

  try {
    return BigInt(text)
  } catch {
    return null
  }
}

export function parseSequenceStep(value: string | number | undefined): bigint | null {
  if (value === undefined || value === null || value === '') {
    return 1n
  }

  const text = String(value).trim()
  if (!INTEGER_STRING_RE.test(text) || text === '0') {
    return null
  }

  try {
    const step = BigInt(text)
    return step > 0n ? step : null
  } catch {
    return null
  }
}

export function sequenceValueAt(start: bigint, rowIndex: number, step: bigint): string {
  return (start + BigInt(rowIndex) * step).toString()
}

export function generateSequenceValues(start: bigint, count: number, step: bigint): string[] {
  return Array.from({ length: count }, (_, index) => sequenceValueAt(start, index, step))
}
