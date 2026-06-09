import { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { sequenceGenExampleDefaults, sequenceOnlyExampleDefaults } from '../examples'
import type { I18nErrorPayload } from '../i18n/errors'
import { formatI18nError } from '../i18n/format'
import I18nHtml, { I18nHtmlMessage } from '../i18n/I18nHtml'
import {
  buildSequenceDownloadName,
  DEFAULT_SEQUENCE_COLUMN,
  DEFAULT_SEQUENCE_DATA,
  DEFAULT_SEQUENCE_ONLY_ROWS,
  DEFAULT_SEQUENCE_START,
  DEFAULT_SEQUENCE_STEP,
  mergeSequenceWithData,
  type SequenceColumnPosition,
} from '../sequenceGen/generator'
import { saveExcelTableDraft } from '../sequenceGen/excelDraft'
import type { ToolId } from '../toolRouting'
import { useToolStatus } from '../toolStatus/context'
import PastedTablePreview from './PastedTablePreview'

type Props = {
  onOpenTool: (toolId: ToolId) => void
}

export default function SequenceGenView({ onOpenTool }: Props) {
  const { t } = useTranslation()
  const reportStatus = useToolStatus('seq-gen')
  const [dataInput, setDataInput] = useState(DEFAULT_SEQUENCE_DATA)
  const [hasHeader, setHasHeader] = useState(false)
  const [start, setStart] = useState(DEFAULT_SEQUENCE_START)
  const [step, setStep] = useState(DEFAULT_SEQUENCE_STEP)
  const [rowCountInput, setRowCountInput] = useState('')
  const [columnName, setColumnName] = useState(DEFAULT_SEQUENCE_COLUMN)
  const [position, setPosition] = useState<SequenceColumnPosition>('first')
  const [output, setOutput] = useState('')
  const [errors, setErrors] = useState<I18nErrorPayload[]>([])
  const [rowCount, setRowCount] = useState(0)
  const [columnCount, setColumnCount] = useState(0)

  const rowCountOverride = useMemo(() => {
    const value = rowCountInput.trim()
    if (!value) {
      return undefined
    }
    const parsed = Number.parseInt(value, 10)
    return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined
  }, [rowCountInput])

  const hasExistingData = dataInput.trim().length > 0

  const runMerge = useCallback(() => {
    const result = mergeSequenceWithData({
      dataInput,
      hasHeader,
      start,
      step,
      rowCount: rowCountOverride,
      columnName,
      position,
    })

    setRowCount(result.rowCount)
    setColumnCount(result.columnCount)
    setErrors(result.errors)

    if (result.errors.length && !result.output) {
      setOutput('')
      reportStatus(t('seqGen.statusFailed'), 'error')
      return
    }

    setOutput(result.output)
    reportStatus(t('seqGen.statusOk', { rows: result.rowCount, cols: result.columnCount }), 'ok')
  }, [columnName, dataInput, hasHeader, position, rowCountOverride, reportStatus, start, step, t])

  useEffect(() => {
    runMerge()
  }, [runMerge])

  const handleCopy = async () => {
    if (!output) {
      reportStatus(t('seqGen.noCopy'), 'error')
      return
    }

    try {
      await navigator.clipboard.writeText(output)
      reportStatus(t('seqGen.copied'), 'ok')
    } catch {
      reportStatus(t('seqGen.copyBlocked'), 'error')
    }
  }

  const handleDownload = () => {
    if (!output) {
      return
    }

    const blob = new Blob([output], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = buildSequenceDownloadName()
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
    reportStatus(t('seqGen.downloaded'), 'ok')
  }

  const handleOpenExcelSql = () => {
    if (!output) {
      reportStatus(t('seqGen.noOutputForExcel'), 'error')
      return
    }

    saveExcelTableDraft(output)
    onOpenTool('excel-sql')
    reportStatus(t('seqGen.sentToExcelSql'), 'ok')
  }

  const handleLoadExample = () => {
    const defaults = sequenceGenExampleDefaults()
    setDataInput(defaults.dataInput)
    setHasHeader(defaults.hasHeader)
    setStart(defaults.start)
    setStep(defaults.step)
    setRowCountInput('')
    setColumnName(defaults.columnName)
    setPosition(defaults.position)
  }

  const handleLoadSequenceOnlyExample = () => {
    const defaults = sequenceOnlyExampleDefaults()
    setDataInput(defaults.dataInput)
    setHasHeader(defaults.hasHeader)
    setStart(defaults.start)
    setStep(defaults.step)
    setRowCountInput(defaults.rowCount)
    setColumnName(defaults.columnName)
    setPosition(defaults.position)
  }

  return (
    <>
      <header className="view-header view-header-split">
        <div>
          <h2>{t('seqGen.title')}</h2>
          <p className="subtitle">{t('seqGen.subtitle')}</p>
        </div>
        <div className="view-toolbar">
          <button type="button" className="btn btn-primary" onClick={runMerge}>
            {t('seqGen.merge')}
          </button>
          <button type="button" className="btn btn-ghost" onClick={handleCopy} disabled={!output}>
            {t('common.copyResult')}
          </button>
          <button type="button" className="btn btn-ghost" onClick={handleDownload} disabled={!output}>
            {t('common.downloadTxt')}
          </button>
          <button type="button" className="btn btn-ghost" onClick={handleOpenExcelSql} disabled={!output}>
            {t('seqGen.openExcelSql')}
          </button>
          <button type="button" className="btn btn-ghost" onClick={handleLoadExample}>
            {t('seqGen.loadMergeExample')}
          </button>
          <button type="button" className="btn btn-ghost" onClick={handleLoadSequenceOnlyExample}>
            {t('seqGen.loadSequenceOnlyExample')}
          </button>
        </div>
      </header>

      <main className="main">
        <section className="panel sql-input-panel">
          <div className="panel-header">
            <h3>{t('seqGen.dataInput')}</h3>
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
              <label htmlFor="seqDataInput">{t('seqGen.existingData')}</label>
              <textarea
                id="seqDataInput"
                className="textarea textarea-compact"
                value={dataInput}
                onChange={(e) => setDataInput(e.target.value)}
                placeholder={t('seqGen.dataPlaceholder')}
                spellCheck={false}
              />
              <I18nHtml
                as="p"
                className="hint"
                i18nKey="seqGen.dataHint"
                values={{ defaultRows: DEFAULT_SEQUENCE_ONLY_ROWS }}
              />
            </div>

            <label className="checkbox-label seq-gen-checkbox">
              <input
                type="checkbox"
                checked={hasHeader}
                onChange={(e) => setHasHeader(e.target.checked)}
              />
              {t('seqGen.hasHeader')}
            </label>

            <PastedTablePreview text={dataInput} hasHeader={hasHeader} />

            <div className="field seq-gen-settings">
              <div className="seq-gen-settings-grid">
                <label>
                  <span>{t('seqGen.columnName')}</span>
                  <input
                    type="text"
                    value={columnName}
                    onChange={(e) => setColumnName(e.target.value)}
                    spellCheck={false}
                  />
                </label>
                <label>
                  <span>{t('seqGen.start')}</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={start}
                    onChange={(e) => setStart(e.target.value)}
                    spellCheck={false}
                  />
                </label>
                <label>
                  <span>{t('seqGen.step')}</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={step}
                    onChange={(e) => setStep(e.target.value)}
                    spellCheck={false}
                  />
                </label>
                <label>
                  <span>{t('seqGen.rowCount')}</span>
                  <input
                    type="number"
                    min={1}
                    value={rowCountInput}
                    onChange={(e) => setRowCountInput(e.target.value)}
                    placeholder={
                      hasExistingData
                        ? t('seqGen.rowCountAuto')
                        : t('seqGen.rowCountWhenEmpty', { count: DEFAULT_SEQUENCE_ONLY_ROWS })
                    }
                  />
                </label>
                <label>
                  <span>{t('seqGen.position')}</span>
                  <select
                    value={position}
                    onChange={(e) => setPosition(e.target.value as SequenceColumnPosition)}
                  >
                    <option value="first">{t('seqGen.positionFirst')}</option>
                    <option value="last">{t('seqGen.positionLast')}</option>
                  </select>
                </label>
              </div>
              <p className="hint">
                {t('seqGen.settingsHint', { defaultRows: DEFAULT_SEQUENCE_ONLY_ROWS })}
              </p>
            </div>

            <div className="stats" aria-live="polite">
              <div className="stat-card">
                <strong>{rowCount}</strong>
                <span>{t('seqGen.statRows')}</span>
              </div>
              <div className="stat-card">
                <strong>{columnCount}</strong>
                <span>{t('seqGen.statCols')}</span>
              </div>
            </div>
          </div>
        </section>

        <section className="panel sql-output-panel">
          <div className="panel-header">
            <h3>{t('seqGen.mergedTable')}</h3>
          </div>
          <textarea
            className="textarea"
            value={output}
            readOnly
            placeholder={t('seqGen.outputPlaceholder')}
            spellCheck={false}
          />
          <PastedTablePreview text={output} hasHeader={hasHeader} />
          <p className="hint seq-gen-output-hint">{t('seqGen.outputHint')}</p>
        </section>
      </main>
    </>
  )
}
