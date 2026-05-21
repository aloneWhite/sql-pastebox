import type { ParseResult } from './parser'

export async function downloadExcel(
  data: ParseResult,
  filename = 'mysql-export.xlsx',
): Promise<void> {
  const XLSX = await import('xlsx')
  const sheetData = [data.headers, ...data.rows]
  const worksheet = XLSX.utils.aoa_to_sheet(sheetData)

  const colWidths = data.headers.map((header, colIndex) => {
    const maxCellLen = Math.max(
      header.length,
      ...data.rows.map((row) => (row[colIndex] ?? '').length),
    )
    return { wch: Math.min(Math.max(maxCellLen + 2, 8), 50) }
  })
  worksheet['!cols'] = colWidths

  const workbook = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Sheet1')
  XLSX.writeFile(workbook, filename)
}
