import { Suspense, lazy, useCallback, useState } from 'react'
import { useTranslation } from 'react-i18next'
import LanguageSwitcher from './i18n/LanguageSwitcher'
import { persistActiveTool, resolveInitialTool, type ToolId } from './toolRouting'

const MysqlExportView = lazy(() => import('./components/MysqlExportView'))
const SqlExtractView = lazy(() => import('./components/SqlExtractView'))
const SqlLinesView = lazy(() => import('./components/SqlLinesView'))
const SqlLogView = lazy(() => import('./components/SqlLogView'))
const KvToJsonView = lazy(() => import('./components/KvToJsonView'))
const ExplainPlanView = lazy(() => import('./components/ExplainPlanView'))

const TOOL_I18N: Record<ToolId, { label: string; desc: string }> = {
  mysql: { label: 'tools.mysql.label', desc: 'tools.mysql.desc' },
  'sql-extract': { label: 'tools.sqlExtract.label', desc: 'tools.sqlExtract.desc' },
  'sql-lines': { label: 'tools.sqlLines.label', desc: 'tools.sqlLines.desc' },
  'sql-log': { label: 'tools.sqlLog.label', desc: 'tools.sqlLog.desc' },
  'kv-to-json': { label: 'tools.kvToJson.label', desc: 'tools.kvToJson.desc' },
  'explain-plan': { label: 'tools.explainPlan.label', desc: 'tools.explainPlan.desc' },
}

function renderTool(id: ToolId) {
  switch (id) {
    case 'mysql':
      return <MysqlExportView />
    case 'sql-extract':
      return <SqlExtractView />
    case 'sql-lines':
      return <SqlLinesView />
    case 'sql-log':
      return <SqlLogView />
    case 'kv-to-json':
      return <KvToJsonView />
    case 'explain-plan':
      return <ExplainPlanView />
  }
}

export default function App() {
  const { t } = useTranslation()
  const [activeTool, setActiveTool] = useState<ToolId>(resolveInitialTool)

  const handleToolChange = useCallback((toolId: ToolId) => {
    setActiveTool(toolId)
    persistActiveTool(toolId)
  }, [])

  return (
    <div className="app">
      <header className="app-header">
        <div className="app-header-inner">
          <div className="app-brand">
            <div className="app-brand-row">
              <h1>{t('app.name')}</h1>
              <LanguageSwitcher />
            </div>
            <p className="app-tagline">{t('app.tagline')}</p>
            <p className="app-privacy">{t('app.privacy')}</p>
          </div>
          <nav className="tool-nav" aria-label={t('app.navLabel')}>
            {(Object.keys(TOOL_I18N) as ToolId[]).map((id) => (
              <button
                key={id}
                type="button"
                className={`tool-nav-btn ${activeTool === id ? 'active' : ''}`}
                onClick={() => handleToolChange(id)}
                aria-current={activeTool === id ? 'page' : undefined}
              >
                <span className="tool-nav-label">{t(TOOL_I18N[id].label)}</span>
                <span className="tool-nav-desc">{t(TOOL_I18N[id].desc)}</span>
              </button>
            ))}
          </nav>
        </div>
      </header>

      <div className="tool-content">
        <Suspense fallback={<div className="tool-loading">{t('app.loadingTool')}</div>}>
          {renderTool(activeTool)}
        </Suspense>
      </div>
    </div>
  )
}
