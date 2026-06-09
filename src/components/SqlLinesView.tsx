import { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { SQL_LINES_TEMPLATE, SQL_LINES_VALUES_EXAMPLE } from '../examples'
import { convertToSqlIn } from '../sqlLines/generator'
import I18nHtml from '../i18n/I18nHtml'

export default function SqlLinesView() {
  const { t } = useTranslation()
  const [input, setInput] = useState('')
  const [sqlTemplate, setSqlTemplate] = useState(SQL_LINES_TEMPLATE)
  const [useDoubleQuotes, setUseDoubleQuotes] = useState(false)
  const [removeDuplicates, setRemoveDuplicates] = useState(true)
  const [removeEmpty, setRemoveEmpty] = useState(true)
  const [copyHint, setCopyHint] = useState<string | null>(null)

  const result = useMemo(
    () =>
      convertToSqlIn(
        input,
        {
          useDoubleQuotes,
          removeDuplicates,
          removeEmpty,
        },
        sqlTemplate,
      ),
    [input, useDoubleQuotes, removeDuplicates, removeEmpty, sqlTemplate],
  )

  const handleCopy = useCallback(async () => {
    if (!result.sql) return

    try {
      await navigator.clipboard.writeText(result.sql)
      setCopyHint(t('common.copiedToClipboard'))
    } catch {
      setCopyHint(t('common.copyFailedManual'))
    }
  }, [result.sql, t])

  useEffect(() => {
    if (!copyHint) return
    const timer = window.setTimeout(() => setCopyHint(null), 2000)
    return () => window.clearTimeout(timer)
  }, [copyHint])

  const handleClear = () => {
    setInput('')
    setCopyHint(null)
  }

  const handleLoadExample = () => {
    setInput(SQL_LINES_VALUES_EXAMPLE)
    setSqlTemplate(SQL_LINES_TEMPLATE)
    setCopyHint(null)
  }

  const outputLabel = result.merged ? t('sqlLines.fullSql') : t('sqlLines.inClause')
  const showInClauseOnly = result.merged && result.inClause

  return (
    <>
      <header className="view-header view-header-split">
        <div>
          <h2>{t('sqlLines.title')}</h2>
          <I18nHtml as="p" className="subtitle" i18nKey="sqlLines.subtitle" />
        </div>
        <div className="view-toolbar">
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleCopy}
            disabled={!result.sql}
          >
            {t('common.copyResult')}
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
        <section className="panel">
          <div className="panel-header">
            <h3>{t('sqlLines.valueList')}</h3>
            <span className="stat">{t('sqlLines.lineCount', { count: result.inputLineCount })}</span>
          </div>
          <div className="sql-lines-options">
            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={useDoubleQuotes}
                onChange={(e) => setUseDoubleQuotes(e.target.checked)}
              />
              {t('sqlLines.useDoubleQuotes')}
            </label>
            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={removeDuplicates}
                onChange={(e) => setRemoveDuplicates(e.target.checked)}
              />
              {t('sqlLines.dedupe')}
            </label>
            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={removeEmpty}
                onChange={(e) => setRemoveEmpty(e.target.checked)}
              />
              {t('sqlLines.skipEmpty')}
            </label>
          </div>
          <textarea
            className="textarea"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={t('sqlLines.placeholder')}
            spellCheck={false}
          />
        </section>

        <section className="panel sql-lines-output-panel">
          <div className="panel-header">
            <h3>{outputLabel}</h3>
            <span className="stat">
              {result.itemCount > 0
                ? t('sqlLines.itemsChars', { items: result.itemCount, chars: result.sql.length })
                : t('common.chars', { count: result.sql.length })}
              {copyHint ? ` · ${copyHint}` : ''}
            </span>
          </div>

          <div className="sql-lines-template-wrap">
            <label htmlFor="sqlTemplate">{t('sqlLines.sqlTemplate')}</label>
            <textarea
              id="sqlTemplate"
              className="textarea textarea-compact sql-lines-template"
              value={sqlTemplate}
              onChange={(e) => setSqlTemplate(e.target.value)}
              placeholder="SELECT * FROM t WHERE code IN () AND status = '0';"
              spellCheck={false}
            />
            <I18nHtml as="p" className="hint" i18nKey="sqlLines.templateHint" />
          </div>

          {showInClauseOnly && (
            <div className="sql-lines-in-preview">
              <span className="sql-lines-in-label">{t('sqlLines.inClauseLabel')}</span>
              <code>{result.inClause}</code>
            </div>
          )}

          <textarea
            className="textarea textarea-output sql-lines-output"
            value={result.sql}
            readOnly
            placeholder={
              sqlTemplate.trim() ? t('sqlLines.outputMerged') : t('sqlLines.outputInOnly')
            }
            spellCheck={false}
          />
        </section>
      </main>
    </>
  )
}
