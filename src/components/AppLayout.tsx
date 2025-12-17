import { clsx } from 'clsx'
import { Languages, Moon, Sun } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { NavLink, Outlet } from 'react-router-dom'

import { useAppStore } from '@/store/appStore'

const linkClassName = ({ isActive }: { isActive: boolean }) =>
  clsx(
    'rounded px-3 py-2 text-sm font-medium transition',
    isActive
      ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
      : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-900',
  )

export function AppLayout() {
  const { t, i18n } = useTranslation()
  const theme = useAppStore((s) => s.theme)
  const toggleTheme = useAppStore((s) => s.toggleTheme)

  const toggleLanguage = async () => {
    const next = i18n.language?.startsWith('zh') ? 'en' : 'zh'
    await i18n.changeLanguage(next)
  }

  return (
    <div className="min-h-full bg-white text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <header className="sticky top-0 border-b border-slate-200/60 bg-white/80 backdrop-blur dark:border-slate-800 dark:bg-slate-950/80">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-4">
            <div className="text-sm font-semibold tracking-wide">{t('appName')}</div>
            <nav className="flex items-center gap-1">
              <NavLink to="/" end className={linkClassName}>
                {t('nav.home')}
              </NavLink>
              <NavLink to="/form" className={linkClassName}>
                {t('nav.form')}
              </NavLink>
              <NavLink to="/query" className={linkClassName}>
                {t('nav.query')}
              </NavLink>
              <NavLink to="/roads" className={linkClassName}>
                {t('nav.roads')}
              </NavLink>
              <NavLink to="/map3d" className={linkClassName}>
                {t('nav.map3d')}
              </NavLink>
              <NavLink to="/store" className={linkClassName}>
                {t('nav.store')}
              </NavLink>
            </nav>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleLanguage}
              className="inline-flex items-center gap-2 rounded border border-slate-200 px-3 py-2 text-sm hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-900"
            >
              <Languages size={16} />
              {i18n.language?.startsWith('zh') ? '中文' : 'EN'}
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              className="inline-flex items-center gap-2 rounded border border-slate-200 px-3 py-2 text-sm hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-900"
            >
              {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
              {theme === 'dark' ? 'Light' : 'Dark'}
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-6 py-8">
        <Outlet />
      </main>
    </div>
  )
}
