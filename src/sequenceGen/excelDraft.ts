const EXCEL_TABLE_DRAFT_KEY = 'sql-pastebox-excel-table-draft'

export function saveExcelTableDraft(table: string): void {
  try {
    localStorage.setItem(EXCEL_TABLE_DRAFT_KEY, table)
  } catch {
    // private mode / quota
  }
}

export function readExcelTableDraft(): string | null {
  try {
    return localStorage.getItem(EXCEL_TABLE_DRAFT_KEY)
  } catch {
    return null
  }
}

export function clearExcelTableDraft(): void {
  try {
    localStorage.removeItem(EXCEL_TABLE_DRAFT_KEY)
  } catch {
    // ignore
  }
}
