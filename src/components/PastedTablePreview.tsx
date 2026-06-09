import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import I18nHtml from '../i18n/I18nHtml'
import { parseTableForPreview } from '../sqlTemplate/parseTable'

type Props = {
  text: string
  hasHeader: boolean
}

export default function PastedTablePreview({ text, hasHeader }: Props) {
  const { t } = useTranslation()

  const preview = useMemo(
    () => parseTableForPreview(text, hasHeader),
    [text, hasHeader],
  )

  if (!preview || (!preview.rows.length && !preview.headerLabels?.length)) {
    return null
  }

  return (
    <div className="pasted-table-preview">
      <p className="pasted-table-preview-title">{t('common.tablePreview')}</p>
      <I18nHtml
        as="p"
        className="hint pasted-table-preview-hint"
        i18nKey="common.tablePreviewHint"
      />
      <div className="table-wrap pasted-table-preview-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th className="row-num">#</th>
              {preview.columnLetters.map((letter, index) => (
                <th key={letter} className="column-letter-header">
                  <span className="column-letter-ref">{letter}</span>
                  {preview.headerLabels?.[index] ? (
                    <span className="column-header-label">{preview.headerLabels[index]}</span>
                  ) : null}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {preview.rows.map((row, rowIndex) => (
              <tr key={rowIndex}>
                <td className="row-num">{rowIndex + 1}</td>
                {row.map((cell, colIndex) => (
                  <td key={colIndex} title={cell}>
                    {cell === '' ? <span className="null-value">—</span> : cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
