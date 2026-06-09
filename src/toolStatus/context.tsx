import { createContext, useCallback, useContext, useMemo, type ReactNode } from 'react'
import type { ToolId } from '../toolRouting'

export type ToolStatusType = '' | 'error' | 'ok'

export type ToolStatus = {
  message: string
  type: ToolStatusType
}

type ToolStatusContextValue = {
  reportStatus: (toolId: ToolId, status: ToolStatus) => void
}

const ToolStatusContext = createContext<ToolStatusContextValue | null>(null)

export function ToolStatusProvider({
  children,
  onReport,
}: {
  children: ReactNode
  onReport: (toolId: ToolId, status: ToolStatus) => void
}) {
  const value = useMemo(
    () => ({
      reportStatus: onReport,
    }),
    [onReport],
  )

  return <ToolStatusContext.Provider value={value}>{children}</ToolStatusContext.Provider>
}

export function useToolStatus(toolId: ToolId) {
  const ctx = useContext(ToolStatusContext)
  if (!ctx) {
    throw new Error('useToolStatus must be used within ToolStatusProvider')
  }

  return useCallback(
    (message: string, type: ToolStatusType = '') => {
      ctx.reportStatus(toolId, { message, type })
    },
    [ctx, toolId],
  )
}
