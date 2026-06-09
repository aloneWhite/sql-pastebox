import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { MYBATIS_LOG_EXAMPLE } from '../examples'
import { formatI18nError } from '../i18n/format'
import { I18nHtmlMessage } from '../i18n/I18nHtml'
import { convertMybatisLog } from '../sqlLog/converter'

export default function SqlLogView() {
  const { t } = useTranslation()
  const [input, setInput] = useState('')
  const [copyHint, setCopyHint] = useState<string | null>(null)

  const result = useMemo(() => convertMybatisLog(input), [input])

  const handleCopy = async () => {
    if (!result.ok || !result.sql) return

    try {
      await navigator.clipboard.writeText(result.sql)
      setCopyHint(t('common.copied'))
    } catch {
      setCopyHint(t('common.copyFailed'))
    }
    window.setTimeout(() => setCopyHint(null), 2000)
  }

  const handleClear = () => {
    setInput('')
    setCopyHint(null)
  }

  const handleLoadExample = () => {
    setInput(MYBATIS_LOG_EXAMPLE)
    setCopyHint(null)
  }

  return (
    <>
      <header className="view-header view-header-split">
        <div>
          <h2>{t('sqlLog.title')}</h2>
          <p className="subtitle">{t('sqlLog.subtitle')}</p>
        </div>
        <div className="view-toolbar">
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleCopy}
            disabled={!result.ok || !result.sql}
          >
            {t('common.copySql')}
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
            <h3>{t('sqlLog.logInput')}</h3>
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
            placeholder={t('sqlLog.placeholder')}
            spellCheck={false}
          />
        </section>

        <section className="panel">
          <div className="panel-header">
            <h3>{t('sqlLog.sqlOutput')}</h3>
            {result.ok && result.sql && (
              <span className="stat">
                {t('common.chars', { count: result.sql.length })}
                {copyHint ? ` · ${copyHint}` : ''}
              </span>
            )}
          </div>

          {!input.trim() && (
            <div className="empty-state">
              <p>{t('sqlLog.emptyOutput')}</p>
              <button type="button" className="btn btn-ghost btn-sm" onClick={handleLoadExample}>
                {t('common.loadExample')}
              </button>
            </div>
          )}

          {result.ok && result.sql && (
            <textarea className="textarea sql-log-output" value={result.sql} readOnly spellCheck={false} />
          )}
        </section>
      </main>
    </>
  )
}
