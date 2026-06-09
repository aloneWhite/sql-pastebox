import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { downloadExcel } from '../exportExcel'
import { MYSQL_CLI_EXAMPLE } from '../examples'
import { formatI18nError } from '../i18n/format'
import I18nHtml, { I18nHtmlMessage } from '../i18n/I18nHtml'
import { isParseError, parseMysqlOutput, type ParseResult } from '../parser'

export default function MysqlExportView() {
  const { t } = useTranslation()
  const [input, setInput] = useState('')
  const [parsed, setParsed] = useState<ParseResult | null>(null)
  const [error, setError] = useState<{ key: string; params?: Record<string, string | number> } | null>(
    null,
  )

  const formatLabels: Record<ParseResult['format'], string> = {
    table: t('mysql.formatTable'),
    tsv: t('mysql.formatTsv'),
    vertical: t('mysql.formatVertical'),
  }

  const stats = useMemo(() => {
    if (!parsed) return null
    return {
      columns: parsed.headers.length,
      rows: parsed.rows.length,
      format: formatLabels[parsed.format],
    }
  }, [parsed, t])

  const handleParse = () => {
    const result = parseMysqlOutput(input)
    if (isParseError(result)) {
      setError(result)
      setParsed(null)
      return
    }
    setError(null)
    setParsed(result)
  }

  const handleClear = () => {
    setInput('')
    setParsed(null)
    setError(null)
  }

  const handleDownload = async () => {
    if (!parsed) return
    const timestamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')
    await downloadExcel(parsed, `mysql-export-${timestamp}.xlsx`)
  }

  const handleLoadExample = () => {
    setInput(MYSQL_CLI_EXAMPLE)
    setError(null)
    setParsed(null)
  }

  return (
    <>
      <header className="view-header view-header-split">
        <div>
          <h2>{t('mysql.title')}</h2>
          <p className="subtitle">{t('mysql.subtitle')}</p>
        </div>
        <div className="view-toolbar">
          <button type="button" className="btn btn-primary" onClick={handleParse}>
            {t('common.parse')}
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={handleDownload}
            disabled={!parsed}
          >
            {t('common.downloadExcel')}
          </button>
          <button type="button" className="btn btn-ghost" onClick={handleLoadExample}>
            {t('common.loadExample')}
          </button>
          <button type="button" className="btn btn-ghost" onClick={handleClear}>
            {t('common.clear')}
          </button>
        </div>
      </header>

      <main className="main">
        <section className="panel input-panel">
          <div className="panel-header">
            <h3>{t('common.input')}</h3>
          </div>
          {error && (
            <div className="alert alert-error panel-error-block">
              <I18nHtmlMessage message={formatI18nError(t, error)} />
            </div>
          )}
          <textarea
            className="textarea"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={t('mysql.inputPlaceholder')}
            spellCheck={false}
          />
        </section>

        <section className="panel output-panel">
          <div className="panel-header">
            <h3>{t('mysql.result')}</h3>
            {parsed && (
              <div className="panel-meta">
                <span className="badge">{stats?.format}</span>
                <span className="stat">
                  {t('common.rowsCols', { rows: stats?.rows, cols: stats?.columns })}
                </span>
              </div>
            )}
          </div>

          {!parsed && !error && (
            <div className="empty-state">
              <p>{t('mysql.emptyOutput')}</p>
              <button type="button" className="btn btn-ghost btn-sm" onClick={handleLoadExample}>
                {t('common.loadExample')}
              </button>
            </div>
          )}

          {parsed && (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th className="row-num">#</th>
                    {parsed.headers.map((header, i) => (
                      <th key={i}>{header}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {parsed.rows.map((row, rowIndex) => (
                    <tr key={rowIndex}>
                      <td className="row-num">{rowIndex + 1}</td>
                      {row.map((cell, colIndex) => (
                        <td key={colIndex} title={cell}>
                          {cell === '' ? <span className="null-value">NULL</span> : cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>

      <footer className="footer">
        <I18nHtml as="p" i18nKey="mysql.footer" />
      </footer>
    </>
  )
}
