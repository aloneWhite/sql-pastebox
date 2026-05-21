import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { sqlExtractExampleDefaults } from '../examples'
import type { I18nErrorPayload } from '../i18n/errors'
import { formatI18nError } from '../i18n/format'
import {
  buildDownloadName,
  countPlaceholders,
  DEFAULT_JSON,
  DEFAULT_SQL_TEMPLATE,
  FUNCTION_EXAMPLE,
  generateSql,
  PATH_EXAMPLE,
  type QueryMode,
} from '../sqlExtract/generator'

type StatusType = '' | 'error' | 'ok'

export default function SqlExtractView() {
  const { t } = useTranslation()
  const [jsonInput, setJsonInput] = useState(DEFAULT_JSON)
  const [queryMode, setQueryMode] = useState<QueryMode>('path')
  const [queryInput, setQueryInput] = useState(PATH_EXAMPLE)
  const [sqlTemplate, setSqlTemplate] = useState(DEFAULT_SQL_TEMPLATE)
  const [output, setOutput] = useState('')
  const [status, setStatus] = useState('')
  const [statusType, setStatusType] = useState<StatusType>('')
  const [errors, setErrors] = useState<I18nErrorPayload[]>([])
  const [jsonCount, setJsonCount] = useState(0)
  const [placeholderCount, setPlaceholderCount] = useState(
    countPlaceholders(DEFAULT_SQL_TEMPLATE),
  )
  const [sqlCount, setSqlCount] = useState(0)

  const runGenerate = useCallback(() => {
    const result = generateSql({ jsonInput, queryMode, queryInput, sqlTemplate })

    setJsonCount(result.jsonCount)
    setPlaceholderCount(result.placeholderCount)

    if (result.errors.length && !result.sqlList.length) {
      setOutput('')
      setSqlCount(0)
      setErrors(result.errors)
      setStatus(t('sqlExtract.statusFailed'))
      setStatusType('error')
      return
    }

    const sqlText = result.sqlList.join('\n')
    setOutput(sqlText)
    setSqlCount(result.sqlList.length)
    setErrors(result.errors)

    if (result.errors.length) {
      setStatus(
        t('sqlExtract.statusPartial', {
          count: result.sqlList.length,
          errors: result.errors.length,
        }),
      )
      setStatusType('error')
    } else {
      setStatus(t('sqlExtract.statusOk', { count: result.sqlList.length }))
      setStatusType('ok')
    }
  }, [jsonInput, queryMode, queryInput, sqlTemplate, t])

  useEffect(() => {
    runGenerate()
  }, [runGenerate])

  const handleModeChange = (mode: QueryMode) => {
    setQueryMode(mode)
    setQueryInput(mode === 'function' ? FUNCTION_EXAMPLE : PATH_EXAMPLE)
  }

  const handleCopy = async () => {
    if (!output) {
      setStatus(t('sqlExtract.noCopy'))
      setStatusType('error')
      return
    }

    try {
      await navigator.clipboard.writeText(output)
      setStatus(t('sqlExtract.copied'))
      setStatusType('ok')
    } catch {
      setStatus(t('sqlExtract.copyBlocked'))
      setStatusType('error')
    }
  }

  const handleDownload = () => {
    if (!output) {
      setStatus(t('sqlExtract.noDownload'))
      setStatusType('error')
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
    setStatus(t('sqlExtract.downloaded'))
    setStatusType('ok')
  }

  const handleClearOutput = () => {
    setOutput('')
    setSqlCount(0)
    setErrors([])
    setStatus(t('sqlExtract.cleared'))
    setStatusType('')
  }

  const handleLoadExample = () => {
    const defaults = sqlExtractExampleDefaults()
    setJsonInput(defaults.jsonInput)
    setQueryMode(defaults.queryMode)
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
          <button type="button" className="btn btn-ghost" onClick={handleCopy} disabled={!output}>
            {t('common.copyResult')}
          </button>
          <button type="button" className="btn btn-ghost" onClick={handleDownload} disabled={!output}>
            {t('common.downloadTxt')}
          </button>
          <button type="button" className="btn btn-ghost" onClick={handleLoadExample}>
            {t('common.loadExample')}
          </button>
          <button type="button" className="btn btn-ghost" onClick={handleClearOutput} disabled={!output}>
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

            <div className="field mode-row">
              <div>
                <label htmlFor="queryMode">{t('sqlExtract.extractMode')}</label>
                <select
                  id="queryMode"
                  value={queryMode}
                  onChange={(e) => handleModeChange(e.target.value as QueryMode)}
                >
                  <option value="path">{t('sqlExtract.modePath')}</option>
                  <option value="function">{t('sqlExtract.modeFunction')}</option>
                </select>
              </div>
              <div>
                <label htmlFor="queryInput">{t('sqlExtract.extractMethod')}</label>
                <textarea
                  id="queryInput"
                  className="textarea textarea-compact textarea-short"
                  value={queryInput}
                  onChange={(e) => setQueryInput(e.target.value)}
                  spellCheck={false}
                />
              </div>
            </div>

            <div className="field">
              <label htmlFor="sqlTemplate">{t('sqlExtract.sqlTemplate')}</label>
              <textarea
                id="sqlTemplate"
                className="textarea textarea-compact textarea-short"
                value={sqlTemplate}
                onChange={(e) => {
                  setSqlTemplate(e.target.value)
                  setPlaceholderCount(countPlaceholders(e.target.value))
                }}
                spellCheck={false}
              />
              <p className="hint" dangerouslySetInnerHTML={{ __html: t('sqlExtract.templateHint') }} />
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

            <div className={`status-box ${statusType}`}>
              {status || t('sqlExtract.statusWaiting')}
            </div>

            {errors.length > 0 && (
              <ul className="error-list">
                {errors.map((err, i) => (
                  <li key={i}>{formatI18nError(t, err)}</li>
                ))}
              </ul>
            )}
          </div>
        </section>

        <section className="panel sql-output-panel">
          <div className="panel-header">
            <h3>{t('sqlExtract.outputSql')}</h3>
          </div>
          <textarea className="textarea" value={output} readOnly spellCheck={false} />
        </section>
      </main>
    </>
  )
}
