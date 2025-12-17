import { createBrowserRouter, Navigate } from 'react-router-dom'

import { AppLayout } from '@/components/AppLayout'
import { Map3DPage } from '@/pages/Map3DPage'
import { RoadNetworkPage } from '@/pages/RoadNetworkPage'

export const router = createBrowserRouter([
  {
    path: '/',
    element: <AppLayout />,
    children: [
      { index: true, element: <RoadNetworkPage /> },
      { path: 'roads', element: <RoadNetworkPage /> },
      { path: 'map3d', element: <Map3DPage /> },
      { path: '*', element: <Navigate to="/roads" replace /> },
    ],
  },
])
