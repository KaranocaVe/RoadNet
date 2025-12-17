import { Package, Rocket } from 'lucide-react'
import { Helmet } from 'react-helmet-async'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'

export function HomePage() {
  const { t } = useTranslation()

  return (
    <>
      <Helmet>
        <title>
          {t('nav.home')} · {t('appName')}
        </title>
      </Helmet>

      <div className="space-y-6">
        <div className="rounded-lg border border-slate-200 p-6 dark:border-slate-800">
          <div className="flex items-start gap-4">
            <div className="mt-1 rounded bg-slate-900 p-2 text-white dark:bg-slate-100 dark:text-slate-900">
              <Rocket size={18} />
            </div>
            <div className="space-y-1">
              <h1 className="text-2xl font-semibold">{t('home.title')}</h1>
              <p className="text-slate-600 dark:text-slate-300">{t('home.desc')}</p>
            </div>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-lg border border-slate-200 p-6 dark:border-slate-800">
            <div className="flex items-center gap-3">
              <Package size={18} className="text-slate-500" />
              <h2 className="text-lg font-semibold">{t('home.packagesTitle')}</h2>
            </div>
            <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-slate-600 dark:text-slate-300">
              <li>React Router</li>
              <li>TanStack Query + Devtools</li>
              <li>Zustand + persist</li>
              <li>Tailwind CSS</li>
              <li>MSW (mock API)</li>
              <li>Vitest + Testing Library</li>
            </ul>
          </div>

          <div className="rounded-lg border border-slate-200 p-6 dark:border-slate-800">
            <h2 className="text-lg font-semibold">{t('home.actionsTitle')}</h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
              {t('home.actionsDesc')}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => toast.success(t('home.toastOk'))}
                className="rounded bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
              >
                {t('home.toastBtn')}
              </button>
              <a
                href="https://vite.dev"
                target="_blank"
                rel="noreferrer"
                className="rounded border border-slate-200 px-4 py-2 text-sm font-medium hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-900"
              >
                Vite Docs
              </a>
              <a
                href="https://react.dev"
                target="_blank"
                rel="noreferrer"
                className="rounded border border-slate-200 px-4 py-2 text-sm font-medium hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-900"
              >
                React Docs
              </a>
            </div>
          </div>
        </div>
      </div>
    </>
  )
}
