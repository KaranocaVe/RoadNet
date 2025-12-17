import { Helmet } from 'react-helmet-async'

import { useAppStore } from '@/store/appStore'

export function StorePage() {
  const count = useAppStore((s) => s.count)
  const inc = useAppStore((s) => s.inc)
  const dec = useAppStore((s) => s.dec)
  const reset = useAppStore((s) => s.reset)

  return (
    <>
      <Helmet>
        <title>Store · React Playground</title>
      </Helmet>

      <div className="mx-auto max-w-xl space-y-6">
        <header className="space-y-1">
          <h1 className="text-2xl font-semibold">Zustand Store</h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            全局状态 + localStorage 持久化。
          </p>
        </header>

        <div className="rounded-lg border border-slate-200 p-6 dark:border-slate-800">
          <div className="flex items-center justify-between">
            <div className="text-sm text-slate-600 dark:text-slate-300">Count</div>
            <div className="text-3xl font-semibold tabular-nums">{count}</div>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={dec}
              className="rounded border border-slate-200 px-4 py-2 text-sm font-medium hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-900"
            >
              -1
            </button>
            <button
              type="button"
              onClick={inc}
              className="rounded border border-slate-200 px-4 py-2 text-sm font-medium hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-900"
            >
              +1
            </button>
            <button
              type="button"
              onClick={reset}
              className="rounded bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
            >
              Reset
            </button>
          </div>
        </div>
      </div>
    </>
  )
}
