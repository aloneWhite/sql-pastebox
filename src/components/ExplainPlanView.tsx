import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { EXPLAIN_PLAN_EXAMPLE } from '../examples'
import { analyzeExplainPlan } from '../explainPlan/analyzer'
import { formatI18nError } from '../i18n/format'
import { I18nHtmlMessage } from '../i18n/I18nHtml'

export default function ExplainPlanView() {
  const { t, i18n } = useTranslation()
  const [input, setInput] = useState('')

  const result = useMemo(
    () => analyzeExplainPlan(input),
    [input, i18n.language],
  )

  const handleClear = () => setInput('')
  const handleLoadExample = () => setInput(EXPLAIN_PLAN_EXAMPLE)

  const findingStats = useMemo(() => {
    if (!result.ok) return null
    return {
      warnings: result.findings.filter((f) => f.severity === 'warning').length,
      infos: result.findings.filter((f) => f.severity === 'info').length,
    }
  }, [result])

  const riskySet = result.ok ? new Set(result.riskyRowIndexes) : new Set<number>()

  return (
    <>
      <header className="view-header view-header-split">
        <div>
          <h2>{t('explain.title')}</h2>
          <p className="subtitle">{t('explain.subtitle')}</p>
        </div>
        <div className="view-toolbar">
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
            <h3>{t('explain.input')}</h3>
          </div>
          {input.trim() && !result.ok && (
            <div className="alert alert-error panel-error-block">
              <I18nHtmlMessage message={formatI18nError(t, result.error)} />
            </div>
          )}
          <textarea
            className="textarea"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={t('explain.placeholder')}
            spellCheck={false}
          />
        </section>

        <section className="panel explain-plan-output">
          <div className="panel-header">
            <h3>{t('explain.parseOutput')}</h3>
            {result.ok && (
              <span className="stat">
                {t('common.rows', { count: result.parsed.rows.length })}
                {findingStats && findingStats.warnings > 0
                  ? ` · ${t('common.warningsCount', { count: findingStats.warnings })}`
                  : ''}
                {findingStats && findingStats.infos > 0
                  ? ` · ${t('common.infosCount', { count: findingStats.infos })}`
                  : ''}
              </span>
            )}
          </div>

          {!input.trim() && (
            <div className="empty-state">
              <p>{t('explain.emptyOutput')}</p>
              <button type="button" className="btn btn-ghost btn-sm" onClick={handleLoadExample}>
                {t('common.loadExample')}
              </button>
            </div>
          )}

          {result.ok && (
            <>
              <div className="table-wrap explain-plan-table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th className="row-num">#</th>
                      {result.parsed.headers.map((header, i) => (
                        <th key={i}>{header}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {result.parsed.rows.map((row, rowIndex) => (
                      <tr
                        key={rowIndex}
                        className={riskySet.has(rowIndex) ? 'explain-row-risky' : undefined}
                      >
                        <td className="row-num">{rowIndex + 1}</td>
                        {row.map((cell, colIndex) => (
                          <td key={colIndex} title={cell}>
                            {cell === '' ? (
                              <span className="null-value">NULL</span>
                            ) : (
                              cell
                            )}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="explain-findings">
                <h4 className="explain-findings-title">{t('explain.findingsTitle')}</h4>
                {result.findings.length === 0 ? (
                  <p className="hint">{t('explain.noFindings')}</p>
                ) : (
                  <ul className="finding-list">
                    {result.findings.map((f, i) => (
                      <li key={i} className={`finding-item finding-${f.severity}`}>
                        <span className="finding-badge">
                          {t(`explain.severity.${f.severity}`)}
                          {f.rowIndex !== undefined
                            ? ` · ${t('common.rowNum', { num: f.rowIndex + 1 })}`
                            : ''}
                        </span>
                        <p className="finding-message">
                          {t(f.messageKey, f.messageParams)}
                        </p>
                        {f.suggestionKey && (
                          <p className="finding-suggestion">
                            {t(f.suggestionKey, f.suggestionParams)}
                          </p>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </>
          )}
        </section>
      </main>
    </>
  )
}
