import { Suspense, lazy, useCallback, useState } from 'react'
import { useTranslation } from 'react-i18next'
import LanguageSwitcher from './i18n/LanguageSwitcher'
import {
  TOOL_IDS,
  persistActiveTool,
  resolveInitialTool,
  type ToolId,
} from './toolRouting'
import {
  ToolStatusProvider,
  type ToolStatus,
} from './toolStatus/context'

const MysqlExportView = lazy(() => import('./components/MysqlExportView'))
const SqlExtractView = lazy(() => import('./components/SqlExtractView'))
const SequenceGenView = lazy(() => import('./components/SequenceGenView'))
const ExcelSqlView = lazy(() => import('./components/ExcelSqlView'))
const SqlLinesView = lazy(() => import('./components/SqlLinesView'))
const SqlLogView = lazy(() => import('./components/SqlLogView'))
const KvToJsonView = lazy(() => import('./components/KvToJsonView'))
const ExplainPlanView = lazy(() => import('./components/ExplainPlanView'))

const TOOL_I18N: Record<ToolId, { label: string; desc: string }> = {
  mysql: { label: 'tools.mysql.label', desc: 'tools.mysql.desc' },
  'sql-extract': { label: 'tools.sqlExtract.label', desc: 'tools.sqlExtract.desc' },
  'seq-gen': { label: 'tools.seqGen.label', desc: 'tools.seqGen.desc' },
  'excel-sql': { label: 'tools.excelSql.label', desc: 'tools.excelSql.desc' },
  'sql-lines': { label: 'tools.sqlLines.label', desc: 'tools.sqlLines.desc' },
  'sql-log': { label: 'tools.sqlLog.label', desc: 'tools.sqlLog.desc' },
  'kv-to-json': { label: 'tools.kvToJson.label', desc: 'tools.kvToJson.desc' },
  'explain-plan': { label: 'tools.explainPlan.label', desc: 'tools.explainPlan.desc' },
}

function renderTool(id: ToolId, isActive: boolean, onOpenTool: (toolId: ToolId) => void) {
  switch (id) {
    case 'mysql':
      return <MysqlExportView />
    case 'sql-extract':
      return <SqlExtractView />
    case 'seq-gen':
      return <SequenceGenView onOpenTool={onOpenTool} />
    case 'excel-sql':
      return <ExcelSqlView isActive={isActive} />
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

function mountToolList(initial: ToolId): ToolId[] {
  return [initial]
}

function addMountedTool(list: ToolId[], toolId: ToolId): ToolId[] {
  return list.includes(toolId) ? list : [...list, toolId]
}

export default function App() {
  const { t } = useTranslation()
  const initialTool = resolveInitialTool()
  const [activeTool, setActiveTool] = useState<ToolId>(initialTool)
  const [mountedTools, setMountedTools] = useState<ToolId[]>(() => mountToolList(initialTool))
  const [statusByTool, setStatusByTool] = useState<Partial<Record<ToolId, ToolStatus>>>({})

  const reportStatus = useCallback((toolId: ToolId, status: ToolStatus) => {
    setStatusByTool((prev) => ({ ...prev, [toolId]: status }))
  }, [])

  const handleOpenTool = useCallback((toolId: ToolId) => {
    setActiveTool(toolId)
    setMountedTools((prev) => addMountedTool(prev, toolId))
    persistActiveTool(toolId)
  }, [])

  const handleToolChange = useCallback(
    (toolId: ToolId) => {
      handleOpenTool(toolId)
    },
    [handleOpenTool],
  )

  const activeStatus = statusByTool[activeTool]
  const showStatus = Boolean(activeStatus?.message && activeStatus.type)

  return (
    <ToolStatusProvider onReport={reportStatus}>
      <div className="app">
        <header className={`app-header${showStatus ? ' has-status' : ''}`}>
          <div className="app-header-shell">
            <div className="app-brand">
              <div className="app-brand-row">
                <h1>{t('app.name')}</h1>
                <p className="app-privacy">{t('app.privacy')}</p>
                <LanguageSwitcher />
              </div>
            </div>
            <nav className="tool-nav" aria-label={t('app.navLabel')}>
              {TOOL_IDS.map((id) => (
                <button
                  key={id}
                  type="button"
                  className={`tool-nav-btn ${activeTool === id ? 'active' : ''}`}
                  onClick={() => handleToolChange(id)}
                  aria-current={activeTool === id ? 'page' : undefined}
                >
                  <span className="tool-nav-label">{t(TOOL_I18N[id].label)}</span>
                </button>
              ))}
            </nav>
            {showStatus && activeStatus && (
              <div
                className={`app-status-bar ${activeStatus.type}`}
                role="status"
                aria-live="polite"
              >
                {activeStatus.message}
              </div>
            )}
          </div>
        </header>

        <div className="tool-content">
          {mountedTools.map((id) => {
            const isActive = activeTool === id
            return (
              <div
                key={id}
                className={`tool-panel${isActive ? '' : ' tool-panel-hidden'}`}
                aria-hidden={!isActive}
              >
                <Suspense fallback={<div className="tool-loading">{t('app.loadingTool')}</div>}>
                  {renderTool(id, isActive, handleOpenTool)}
                </Suspense>
              </div>
            )
          })}
        </div>
      </div>
    </ToolStatusProvider>
  )
}
