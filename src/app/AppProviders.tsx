import 'nprogress/nprogress.css'

import { QueryClientProvider } from '@tanstack/react-query'
import { ReactQueryDevtools } from '@tanstack/react-query-devtools'
import { type ReactNode, useEffect } from 'react'
import { ErrorBoundary } from 'react-error-boundary'
import { HelmetProvider } from 'react-helmet-async'
import { Toaster } from 'react-hot-toast'

import { FallbackErrorPage } from '@/components/FallbackErrorPage'
import { useAppStore } from '@/store/appStore'

import { queryClient } from './queryClient'

type Props = {
  children: ReactNode
}

export function AppProviders({ children }: Props) {
  const theme = useAppStore((s) => s.theme)

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark')
  }, [theme])

  return (
    <ErrorBoundary FallbackComponent={FallbackErrorPage}>
      <HelmetProvider>
        <QueryClientProvider client={queryClient}>
          {children}
          <ReactQueryDevtools initialIsOpen={false} />
          <Toaster position="top-right" />
        </QueryClientProvider>
      </HelmetProvider>
    </ErrorBoundary>
  )
}
