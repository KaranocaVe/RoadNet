import { useQuery } from '@tanstack/react-query'
import { RefreshCw } from 'lucide-react'
import { Helmet } from 'react-helmet-async'

import { http } from '@/lib/http'

type Todo = {
  id: string
  title: string
  completed: boolean
}

async function fetchTodos(): Promise<Todo[]> {
  const { data } = await http.get<{ todos: Todo[] }>('/todos')
  return data.todos
}

export function QueryPage() {
  const { data, error, isPending, isFetching, refetch } = useQuery({
    queryKey: ['todos'],
    queryFn: fetchTodos,
  })

  return (
    <>
      <Helmet>
        <title>Query · React Playground</title>
      </Helmet>

      <div className="space-y-4">
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <h1 className="text-2xl font-semibold">TanStack Query + Axios</h1>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              请求{' '}
              <code className="rounded bg-slate-100 px-1 py-0.5 dark:bg-slate-900">/api/todos</code>
              （dev 默认由 MSW mock）。
            </p>
          </div>
          <button
            type="button"
            onClick={() => refetch()}
            className="inline-flex items-center gap-2 rounded border border-slate-200 px-3 py-2 text-sm font-medium hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-900"
          >
            <RefreshCw size={16} className={isFetching ? 'animate-spin' : undefined} />
            Refresh
          </button>
        </header>

        <div className="rounded-lg border border-slate-200 p-6 dark:border-slate-800">
          {isPending && <p className="text-sm text-slate-600 dark:text-slate-300">Loading…</p>}
          {error && (
            <p className="text-sm text-red-600 dark:text-red-400">
              {error instanceof Error ? error.message : 'Unknown error'}
            </p>
          )}
          {data && (
            <ul className="space-y-2">
              {data.map((todo) => (
                <li
                  key={todo.id}
                  className="flex items-center justify-between gap-4 rounded border border-slate-200 px-4 py-3 text-sm dark:border-slate-800"
                >
                  <span className="font-medium">{todo.title}</span>
                  <span
                    className={
                      todo.completed
                        ? 'rounded bg-emerald-100 px-2 py-1 text-xs text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-200'
                        : 'rounded bg-amber-100 px-2 py-1 text-xs text-amber-700 dark:bg-amber-900/40 dark:text-amber-200'
                    }
                  >
                    {todo.completed ? 'done' : 'todo'}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </>
  )
}
