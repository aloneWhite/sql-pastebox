import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { excelSqlExampleDefaults } from '../examples'
import type { I18nErrorPayload } from '../i18n/errors'
import { formatI18nError } from '../i18n/format'
import I18nHtml, { I18nHtmlMessage } from '../i18n/I18nHtml'
import {
  buildDownloadName,
  DEFAULT_AUTO_INCREMENT_FIELDS,
  DEFAULT_AUTO_INCREMENT_START,
  DEFAULT_EXCEL_TABLE,
  DEFAULT_SQL_TEMPLATE,
  generateExcelSql,
  type ColumnMapping,
} from '../excelSql/generator'
import { clearExcelTableDraft, readExcelTableDraft } from '../sequenceGen/excelDraft'
import { countPlaceholders, escapeAllTemplateEmptyStrings } from '../sqlTemplate/fill'
import { useToolStatus } from '../toolStatus/context'
import PastedTablePreview from './PastedTablePreview'

type Props = {
  isActive?: boolean
}

export default function ExcelSqlView({ isActive = true }: Props) {
  const { t } = useTranslation()
  const reportStatus = useToolStatus('excel-sql')
  const [tableInput, setTableInput] = useState(DEFAULT_EXCEL_TABLE)
  const [sqlTemplate, setSqlTemplate] = useState(DEFAULT_SQL_TEMPLATE)
  const [hasHeader, setHasHeader] = useState(false)
  const [autoIncrementFields, setAutoIncrementFields] = useState(DEFAULT_AUTO_INCREMENT_FIELDS)
  const [autoIncrementStart, setAutoIncrementStart] = useState(DEFAULT_AUTO_INCREMENT_START)
  const [formulaRowInput, setFormulaRowInput] = useState('')
  const [output, setOutput] = useState('')
  const [excelFormula, setExcelFormula] = useState('')
  const [columnMappings, setColumnMappings] = useState<ColumnMapping[]>([])
  const [tableColumns, setTableColumns] = useState<string[]>([])
  const [columnRefCount, setColumnRefCount] = useState(0)
  const [errors, setErrors] = useState<I18nErrorPayload[]>([])
  const [dataRowCount, setDataRowCount] = useState(0)
  const [sqlCount, setSqlCount] = useState(0)
  const [placeholderCount, setPlaceholderCount] = useState(
    countPlaceholders(DEFAULT_SQL_TEMPLATE),
  )
  const [resolvedFormulaRow, setResolvedFormulaRow] = useState(1)

  useEffect(() => {
    if (!isActive) {
      return
    }
    const draft = readExcelTableDraft()
    if (!draft) {
      return
    }
    setTableInput(draft)
    setHasHeader(true)
    clearExcelTableDraft()
    reportStatus(t('excelSql.loadedDraft'), 'ok')
  }, [isActive, reportStatus, t])

  const runGenerate = useCallback(() => {
    const formulaRow = formulaRowInput.trim()
      ? Number.parseInt(formulaRowInput, 10)
      : undefined

    const result = generateExcelSql({
      tableInput,
      sqlTemplate,
      hasHeader,
      formulaRow: Number.isFinite(formulaRow) ? formulaRow : undefined,
      autoIncrementFields,
      autoIncrementStart,
    })

    setDataRowCount(result.dataRowCount)
    setPlaceholderCount(result.placeholderCount)
    setColumnMappings(result.columnMappings)
    setTableColumns(result.tableColumns)
    setColumnRefCount(result.columnRefCount)
    setResolvedFormulaRow(result.formulaRow)
    setExcelFormula(result.excelFormula)

    if (result.errors.length && !result.sqlList.length) {
      setOutput('')
      setSqlCount(0)
      setErrors(result.errors)
      reportStatus(t('excelSql.statusFailed'), 'error')
      return
    }

    const sqlText = result.sqlList.join('\n')
    setOutput(sqlText)
    setSqlCount(result.sqlList.length)
    setErrors(result.errors)

    if (result.errors.length) {
      reportStatus(
        t('excelSql.statusPartial', {
          count: result.sqlList.length,
          errors: result.errors.length,
        }),
        'error',
      )
    } else {
      reportStatus(t('excelSql.statusOk', { count: result.sqlList.length }), 'ok')
    }
  }, [
    tableInput,
    sqlTemplate,
    hasHeader,
    formulaRowInput,
    autoIncrementFields,
    autoIncrementStart,
    reportStatus,
    t,
  ])

  useEffect(() => {
    runGenerate()
  }, [runGenerate])

  const handleCopySql = async () => {
    if (!output) {
      reportStatus(t('excelSql.noCopy'), 'error')
      return
    }

    try {
      await navigator.clipboard.writeText(output)
      reportStatus(t('excelSql.copiedSql'), 'ok')
    } catch {
      reportStatus(t('excelSql.copyBlocked'), 'error')
    }
  }

  const handleCopyFormula = async () => {
    if (!excelFormula) {
      reportStatus(t('excelSql.noFormula'), 'error')
      return
    }

    try {
      await navigator.clipboard.writeText(excelFormula)
      reportStatus(t('excelSql.copiedFormula'), 'ok')
    } catch {
      reportStatus(t('excelSql.copyBlocked'), 'error')
    }
  }

  const handleDownload = () => {
    if (!output) {
      reportStatus(t('excelSql.noDownload'), 'error')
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
    reportStatus(t('excelSql.downloaded'), 'ok')
  }

  const handleClearOutput = () => {
    setOutput('')
    setExcelFormula('')
    setSqlCount(0)
    setErrors([])
    reportStatus(t('excelSql.cleared'), '')
  }

  const handleEscapeLiteralEmptyStrings = () => {
    const next = escapeAllTemplateEmptyStrings(sqlTemplate)
    setSqlTemplate(next)
    setPlaceholderCount(countPlaceholders(next))
  }

  const handleLoadExample = () => {
    const defaults = excelSqlExampleDefaults()
    setTableInput(defaults.tableInput)
    setSqlTemplate(defaults.sqlTemplate)
    setHasHeader(defaults.hasHeader)
    setAutoIncrementFields(defaults.autoIncrementFields)
    setAutoIncrementStart(defaults.autoIncrementStart)
    setTableColumns([])
    setColumnRefCount(0)
    setFormulaRowInput('')
    setPlaceholderCount(countPlaceholders(defaults.sqlTemplate))
  }

  return (
    <>
      <header className="view-header view-header-split">
        <div>
          <h2>{t('excelSql.title')}</h2>
          <I18nHtml as="p" className="subtitle" i18nKey="excelSql.subtitle" />
        </div>
        <div className="view-toolbar">
          <button type="button" className="btn btn-primary" onClick={runGenerate}>
            {t('common.generate')}
          </button>
          <button type="button" className="btn btn-ghost" onClick={handleCopySql} disabled={!output}>
            {t('common.copyResult')}
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={handleCopyFormula}
            disabled={!excelFormula}
          >
            {t('excelSql.copyFormula')}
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
            <span className="stat">
              {dataRowCount > 0
                ? t('common.rowsCols', { rows: dataRowCount, cols: tableColumns.length || columnMappings.length })
                : ''}
            </span>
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
              <label htmlFor="excelTableInput">{t('excelSql.tableInput')}</label>
              <textarea
                id="excelTableInput"
                className="textarea textarea-compact"
                value={tableInput}
                onChange={(e) => setTableInput(e.target.value)}
                placeholder={t('excelSql.tablePlaceholder')}
                spellCheck={false}
              />
              <I18nHtml as="p" className="hint" i18nKey="excelSql.tableHint" />
            </div>

            <div className="excel-sql-options">
              <label className="checkbox-label">
                <input
                  type="checkbox"
                  checked={hasHeader}
                  onChange={(e) => setHasHeader(e.target.checked)}
                />
                {t('excelSql.hasHeader')}
              </label>
              <label className="excel-formula-row-field">
                <span>{t('excelSql.formulaRow')}</span>
                <input
                  type="number"
                  min={1}
                  value={formulaRowInput}
                  onChange={(e) => setFormulaRowInput(e.target.value)}
                  placeholder={String(resolvedFormulaRow)}
                  aria-label={t('excelSql.formulaRow')}
                />
              </label>
            </div>

            <PastedTablePreview text={tableInput} hasHeader={hasHeader} />

            <div className="field excel-auto-increment-settings">
              <div className="excel-auto-increment-grid">
                <label className="excel-auto-increment-field" htmlFor="autoIncrementFields">
                  <span>{t('excelSql.autoIncrementFields')}</span>
                  <input
                    id="autoIncrementFields"
                    type="text"
                    value={autoIncrementFields}
                    onChange={(e) => setAutoIncrementFields(e.target.value)}
                    placeholder={t('excelSql.autoIncrementFieldsPlaceholder')}
                    spellCheck={false}
                  />
                </label>
                <label className="excel-auto-increment-field" htmlFor="autoIncrementStart">
                  <span>{t('excelSql.autoIncrementStart')}</span>
                  <input
                    id="autoIncrementStart"
                    type="text"
                    inputMode="numeric"
                    value={autoIncrementStart}
                    onChange={(e) => setAutoIncrementStart(e.target.value)}
                    spellCheck={false}
                  />
                </label>
              </div>
              <I18nHtml as="p" className="hint" i18nKey="excelSql.autoIncrementHint" />
            </div>

            <div className="field">
              <div className="field-label-row">
                <label htmlFor="excelSqlTemplate">{t('excelSql.sqlTemplate')}</label>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={handleEscapeLiteralEmptyStrings}
                >
                  {t('excelSql.insertLiteralEmpty')}
                </button>
              </div>
              <textarea
                id="excelSqlTemplate"
                className="textarea textarea-compact textarea-template"
                value={sqlTemplate}
                onChange={(e) => {
                  setSqlTemplate(e.target.value)
                  setPlaceholderCount(countPlaceholders(e.target.value))
                }}
                spellCheck={false}
              />
              <I18nHtml as="p" className="hint" i18nKey="excelSql.templateHint" />
            </div>

            {columnMappings.length > 0 && (
              <div className="excel-column-mapping">
                <p className="excel-column-mapping-title">{t('excelSql.columnMapping')}</p>
                <ul className="excel-column-mapping-list">
                  {columnMappings.map((mapping) => (
                    <li key={`${mapping.fieldName}-${mapping.source}-${mapping.columnIndex ?? mapping.columnLetter ?? 'ref'}`}>
                      <span className="excel-mapping-field">{mapping.fieldName}</span>
                      <span className="excel-mapping-arrow">→</span>
                      <span className="excel-mapping-col">
                        {mapping.source === 'autoIncrement'
                          ? t('excelSql.autoIncrementRef', {
                              start: mapping.autoStart ?? mapping.columnLabel,
                            })
                          : mapping.source === 'columnRef'
                            ? t('excelSql.columnRef', {
                                letter: mapping.columnLetter,
                                label: mapping.columnLabel,
                              })
                            : t('excelSql.columnRef', {
                                letter: mapping.columnLetter,
                                label: mapping.columnLabel,
                              })}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="stats" aria-live="polite">
              <div className="stat-card">
                <strong>{dataRowCount}</strong>
                <span>{t('excelSql.statRows')}</span>
              </div>
              <div className="stat-card">
                <strong>{placeholderCount + columnRefCount}</strong>
                <span>{t('excelSql.statBindings')}</span>
              </div>
              <div className="stat-card">
                <strong>{sqlCount}</strong>
                <span>{t('excelSql.statSql')}</span>
              </div>
            </div>
          </div>
        </section>

        <section className="panel sql-output-panel excel-sql-output-panel">
          <div className="panel-header">
            <h3>{t('excelSql.outputSql')}</h3>
          </div>
          <textarea className="textarea" value={output} readOnly spellCheck={false} />

          <div className="excel-formula-section">
            <div className="panel-header excel-formula-header">
              <h3>{t('excelSql.excelFormula')}</h3>
              <span className="stat">
                {excelFormula
                  ? t('excelSql.formulaRowHint', { row: resolvedFormulaRow })
                  : ''}
              </span>
            </div>
            <textarea
              className="textarea textarea-compact excel-formula-output"
              value={excelFormula}
              readOnly
              placeholder={t('excelSql.formulaPlaceholder')}
              spellCheck={false}
            />
            <p className="hint">{t('excelSql.formulaUsage')}</p>
          </div>
        </section>
      </main>
    </>
  )
}
