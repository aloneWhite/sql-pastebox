import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { DEFAULT_LOOSE_KV_EXAMPLE } from '../examples'
import { formatI18nError } from '../i18n/format'
import I18nHtml, { I18nHtmlMessage } from '../i18n/I18nHtml'
import { convertLooseKvToJson } from '../kvToJson/converter'

export default function KvToJsonView() {
  const { t } = useTranslation()
  const [input, setInput] = useState(DEFAULT_LOOSE_KV_EXAMPLE)
  const [copyHint, setCopyHint] = useState<string | null>(null)

  const result = useMemo(() => convertLooseKvToJson(input), [input])

  const handleCopy = async () => {
    if (!result.ok) return

    try {
      await navigator.clipboard.writeText(result.json)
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
    setInput(DEFAULT_LOOSE_KV_EXAMPLE)
    setCopyHint(null)
  }

  return (
    <>
      <header className="view-header view-header-split">
        <div>
          <h2>{t('kvToJson.title')}</h2>
          <p className="subtitle">{t('kvToJson.subtitle')}</p>
        </div>
        <div className="view-toolbar">
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleCopy}
            disabled={!result.ok}
          >
            {t('common.copyJson')}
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
            <h3>{t('kvToJson.rawText')}</h3>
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
            placeholder={t('kvToJson.placeholder')}
            spellCheck={false}
          />
          <I18nHtml as="p" className="hint panel-hint" i18nKey="kvToJson.hint" />
        </section>

        <section className="panel">
          <div className="panel-header">
            <h3>{t('kvToJson.jsonOutput')}</h3>
            {result.ok && (
              <span className="stat">
                {t('common.fieldsCount', { count: result.fieldCount })} ·{' '}
                {t('common.chars', { count: result.json.length })}
                {copyHint ? ` · ${copyHint}` : ''}
              </span>
            )}
          </div>

          {!input.trim() && (
            <div className="empty-state">
              <p>{t('kvToJson.emptyOutput')}</p>
              <button type="button" className="btn btn-ghost btn-sm" onClick={handleLoadExample}>
                {t('common.loadExample')}
              </button>
            </div>
          )}

          {result.ok && (
            <textarea className="textarea sql-log-output" value={result.json} readOnly spellCheck={false} />
          )}
        </section>
      </main>
    </>
  )
}
