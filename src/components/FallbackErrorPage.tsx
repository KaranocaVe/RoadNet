import { AlertTriangle, RotateCcw } from 'lucide-react'
import type { FallbackProps } from 'react-error-boundary'

export function FallbackErrorPage({ error, resetErrorBoundary }: FallbackProps) {
  return (
    <div className="min-h-full bg-white text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <div className="mx-auto flex max-w-3xl flex-col gap-4 px-6 py-16">
        <div className="flex items-center gap-3">
          <AlertTriangle className="text-amber-500" />
          <h1 className="text-lg font-semibold">Something went wrong</h1>
        </div>
        <pre className="overflow-auto rounded border border-slate-200 bg-slate-50 p-4 text-sm dark:border-slate-800 dark:bg-slate-900">
          {String(error?.message ?? error)}
        </pre>
        <button
          type="button"
          onClick={resetErrorBoundary}
          className="inline-flex w-fit items-center gap-2 rounded bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
        >
          <RotateCcw size={16} />
          Retry
        </button>
      </div>
    </div>
  )
}
