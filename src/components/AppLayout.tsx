import { Outlet } from 'react-router-dom'

export function AppLayout() {
  return (
    <div className="h-full w-full bg-white text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <Outlet />
    </div>
  )
}
