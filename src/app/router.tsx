import { createBrowserRouter } from 'react-router-dom'

import { AppLayout } from '@/components/AppLayout'
import { FormPage } from '@/pages/FormPage'
import { HomePage } from '@/pages/HomePage'
import { Map3DPage } from '@/pages/Map3DPage'
import { NotFoundPage } from '@/pages/NotFoundPage'
import { QueryPage } from '@/pages/QueryPage'
import { RoadNetworkPage } from '@/pages/RoadNetworkPage'
import { RouteErrorPage } from '@/pages/RouteErrorPage'
import { StorePage } from '@/pages/StorePage'

export const router = createBrowserRouter([
  {
    path: '/',
    element: <AppLayout />,
    errorElement: <RouteErrorPage />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'form', element: <FormPage /> },
      { path: 'query', element: <QueryPage /> },
      { path: 'roads', element: <RoadNetworkPage /> },
      { path: 'map3d', element: <Map3DPage /> },
      { path: 'store', element: <StorePage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
])
