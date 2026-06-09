import type { ExtractTable } from '../sqlExtract/generator'

type Props = {
  table: ExtractTable
}

export default function ExtractedJsonTable({ table }: Props) {
  if (!table.rows.length) {
    return null
  }

  const headers = table.headers.length
    ? table.headers
    : Array.from({ length: table.rows[0]?.length ?? 0 }, (_, index) => `col${index + 1}`)

  return (
    <div className="table-wrap sql-extract-table-wrap">
      <table className="data-table">
        <thead>
          <tr>
            <th className="row-num">#</th>
            {headers.map((header, index) => (
              <th key={`${header}-${index}`}>{header}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((row, rowIndex) => (
            <tr key={rowIndex}>
              <td className="row-num">{rowIndex + 1}</td>
              {headers.map((_, colIndex) => {
                const cell = row[colIndex] ?? ''
                return (
                  <td key={colIndex} title={cell}>
                    {cell === '' ? <span className="null-value">—</span> : cell}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
