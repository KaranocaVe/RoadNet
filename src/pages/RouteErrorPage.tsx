import { Helmet } from 'react-helmet-async'
import { isRouteErrorResponse, Link, useRouteError } from 'react-router-dom'

export function RouteErrorPage() {
  const error = useRouteError()

  const title = isRouteErrorResponse(error)
    ? `${error.status} ${error.statusText}`
    : 'Unexpected error'

  const message = isRouteErrorResponse(error)
    ? typeof error.data === 'string'
      ? error.data
      : JSON.stringify(error.data)
    : error instanceof Error
      ? error.message
      : String(error)

  return (
    <>
      <Helmet>
        <title>{title} · React Playground</title>
      </Helmet>

      <div className="mx-auto max-w-xl space-y-4 rounded-lg border border-slate-200 p-6 dark:border-slate-800">
        <h1 className="text-2xl font-semibold">{title}</h1>
        <p className="text-sm whitespace-pre-wrap text-slate-600 dark:text-slate-300">{message}</p>
        <Link
          to="/"
          className="inline-flex w-fit rounded bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
        >
          Back to home
        </Link>
      </div>
    </>
  )
}
