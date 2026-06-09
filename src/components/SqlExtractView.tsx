import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { sqlExtractExampleDefaults } from '../examples'
import type { I18nErrorPayload } from '../i18n/errors'
import { formatI18nError } from '../i18n/format'
import I18nHtml, { I18nHtmlMessage } from '../i18n/I18nHtml'
import ExtractedJsonTable from './ExtractedJsonTable'
import {
  buildDownloadName,
  buildExtractTableTsv,
  DEFAULT_JSON,
  DEFAULT_SQL_TEMPLATE,
  generateSql,
  PATH_EXAMPLE,
  type ExtractTable,
} from '../sqlExtract/generator'
import { countPlaceholders, escapeAllTemplateEmptyStrings } from '../sqlTemplate/fill'
import { useToolStatus } from '../toolStatus/context'

const EMPTY_EXTRACT_TABLE: ExtractTable = { headers: [], rows: [] }

export default function SqlExtractView() {
  const { t } = useTranslation()
  const reportStatus = useToolStatus('sql-extract')
  const [jsonInput, setJsonInput] = useState(DEFAULT_JSON)
  const [queryInput, setQueryInput] = useState(PATH_EXAMPLE)
  const [sqlTemplate, setSqlTemplate] = useState(DEFAULT_SQL_TEMPLATE)
  const [output, setOutput] = useState('')
  const [extractTable, setExtractTable] = useState<ExtractTable>(EMPTY_EXTRACT_TABLE)
  const [errors, setErrors] = useState<I18nErrorPayload[]>([])
  const [jsonCount, setJsonCount] = useState(0)
  const [placeholderCount, setPlaceholderCount] = useState(
    countPlaceholders(DEFAULT_SQL_TEMPLATE),
  )
  const [sqlCount, setSqlCount] = useState(0)

  const runGenerate = useCallback(() => {
    const result = generateSql({ jsonInput, queryInput, sqlTemplate })

    setJsonCount(result.jsonCount)
    setPlaceholderCount(result.placeholderCount)

    setExtractTable(result.extractTable)

    if (result.errors.length && !result.sqlList.length) {
      setOutput('')
      setSqlCount(0)
      setErrors(result.errors)
      reportStatus(t('sqlExtract.statusFailed'), 'error')
      return
    }

    const sqlText = result.sqlList.join('\n')
    setOutput(sqlText)
    setSqlCount(result.sqlList.length)
    setErrors(result.errors)

    if (result.errors.length) {
      reportStatus(
        t('sqlExtract.statusPartial', {
          count: result.sqlList.length,
          errors: result.errors.length,
        }),
        'error',
      )
    } else {
      reportStatus(t('sqlExtract.statusOk', { count: result.sqlList.length }), 'ok')
    }
  }, [jsonInput, queryInput, sqlTemplate, reportStatus, t])

  useEffect(() => {
    runGenerate()
  }, [runGenerate])

  const handleCopySql = async () => {
    if (!output) {
      reportStatus(t('sqlExtract.noCopy'), 'error')
      return
    }

    try {
      await navigator.clipboard.writeText(output)
      reportStatus(t('sqlExtract.copied'), 'ok')
    } catch {
      reportStatus(t('sqlExtract.copyBlocked'), 'error')
    }
  }

  const handleCopyTable = async () => {
    const text = buildExtractTableTsv(extractTable)
    if (!text) {
      reportStatus(t('sqlExtract.noCopyTable'), 'error')
      return
    }

    try {
      await navigator.clipboard.writeText(text)
      reportStatus(t('sqlExtract.copiedTable'), 'ok')
    } catch {
      reportStatus(t('sqlExtract.copyBlocked'), 'error')
    }
  }

  const handleDownload = () => {
    if (!output) {
      reportStatus(t('sqlExtract.noDownload'), 'error')
      return
    }

    const blob = new Blob([output], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = buildDownloadName()
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
    reportStatus(t('sqlExtract.downloaded'), 'ok')
  }

  const handleClearOutput = () => {
    setOutput('')
    setExtractTable(EMPTY_EXTRACT_TABLE)
    setSqlCount(0)
    setErrors([])
    reportStatus(t('sqlExtract.cleared'), '')
  }

  const handleEscapeLiteralEmptyStrings = () => {
    const next = escapeAllTemplateEmptyStrings(sqlTemplate)
    setSqlTemplate(next)
    setPlaceholderCount(countPlaceholders(next))
  }

  const handleLoadExample = () => {
    const defaults = sqlExtractExampleDefaults()
    setJsonInput(defaults.jsonInput)
    setQueryInput(defaults.queryInput)
    setSqlTemplate(defaults.sqlTemplate)
    setPlaceholderCount(countPlaceholders(defaults.sqlTemplate))
  }

  return (
    <>
      <header className="view-header view-header-split">
        <div>
          <h2>{t('sqlExtract.title')}</h2>
          <p className="subtitle">{t('sqlExtract.subtitle')}</p>
        </div>
        <div className="view-toolbar">
          <button type="button" className="btn btn-primary" onClick={runGenerate}>
            {t('common.generate')}
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={handleCopyTable}
            disabled={!extractTable.rows.length}
          >
            {t('sqlExtract.copyTable')}
          </button>
          <button type="button" className="btn btn-ghost" onClick={handleCopySql} disabled={!output}>
            {t('common.copySql')}
          </button>
          <button type="button" className="btn btn-ghost" onClick={handleDownload} disabled={!output}>
            {t('common.downloadTxt')}
          </button>
          <button type="button" className="btn btn-ghost" onClick={handleLoadExample}>
            {t('common.loadExample')}
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={handleClearOutput}
            disabled={!output && !extractTable.rows.length}
          >
            {t('common.clearResult')}
          </button>
        </div>
      </header>

      <main className="main">
        <section className="panel sql-input-panel">
          <div className="panel-header">
            <h3>{t('common.input')}</h3>
          </div>
          <div className="sql-panel-body">
            {errors.length > 0 && (
              <ul className="error-list panel-error-block">
                {errors.map((err, i) => (
                  <li key={i}>
                    <I18nHtmlMessage as="span" message={formatI18nError(t, err)} />
                  </li>
                ))}
              </ul>
            )}

            <div className="field">
              <label htmlFor="jsonInput">{t('sqlExtract.jsonInput')}</label>
              <textarea
                id="jsonInput"
                className="textarea textarea-compact"
                value={jsonInput}
                onChange={(e) => setJsonInput(e.target.value)}
                spellCheck={false}
              />
              <p className="hint">{t('sqlExtract.jsonHint')}</p>
            </div>

            <div className="field">
              <label htmlFor="queryInput">{t('sqlExtract.fieldPaths')}</label>
              <textarea
                id="queryInput"
                className="textarea textarea-compact textarea-short"
                value={queryInput}
                onChange={(e) => setQueryInput(e.target.value)}
                spellCheck={false}
              />
              <p className="hint">{t('sqlExtract.pathHint')}</p>
            </div>

            <div className="field">
              <div className="field-label-row">
                <label htmlFor="sqlTemplate">{t('sqlExtract.sqlTemplate')}</label>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={handleEscapeLiteralEmptyStrings}
                >
                  {t('sqlExtract.insertLiteralEmpty')}
                </button>
              </div>
              <textarea
                id="sqlTemplate"
                className="textarea textarea-compact textarea-template"
                value={sqlTemplate}
                onChange={(e) => {
                  setSqlTemplate(e.target.value)
                  setPlaceholderCount(countPlaceholders(e.target.value))
                }}
                spellCheck={false}
              />
              <I18nHtml as="p" className="hint" i18nKey="sqlExtract.templateHint" />
            </div>

            <div className="stats" aria-live="polite">
              <div className="stat-card">
                <strong>{jsonCount}</strong>
                <span>{t('sqlExtract.statJson')}</span>
              </div>
              <div className="stat-card">
                <strong>{placeholderCount}</strong>
                <span>{t('sqlExtract.statPlaceholders')}</span>
              </div>
              <div className="stat-card">
                <strong>{sqlCount}</strong>
                <span>{t('sqlExtract.statSql')}</span>
              </div>
            </div>
          </div>
        </section>

        <section className="panel sql-output-panel sql-extract-output-panel">
          <div className="panel-header">
            <h3>{t('sqlExtract.extractTable')}</h3>
            <div className="panel-actions">
              {extractTable.rows.length > 0 && (
                <span className="stat">
                  {t('common.rowsCols', {
                    rows: extractTable.rows.length,
                    cols: extractTable.headers.length || extractTable.rows[0]?.length || 0,
                  })}
                </span>
              )}
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={handleCopyTable}
                disabled={!extractTable.rows.length}
              >
                {t('sqlExtract.copyTable')}
              </button>
            </div>
          </div>

          {extractTable.rows.length > 0 ? (
            <ExtractedJsonTable table={extractTable} />
          ) : (
            <div className="empty-state sql-extract-table-empty">
              <p>{t('sqlExtract.extractTableEmpty')}</p>
            </div>
          )}

          <div className="panel-header sql-extract-sql-header">
            <h3>{t('sqlExtract.outputSql')}</h3>
            {sqlCount > 0 && (
              <span className="stat">{t('sqlExtract.statSqlCount', { count: sqlCount })}</span>
            )}
          </div>
          <textarea
            className="textarea sql-extract-sql-output"
            value={output}
            readOnly
            spellCheck={false}
            placeholder={t('sqlExtract.sqlOutputEmpty')}
          />
        </section>
      </main>
    </>
  )
}
