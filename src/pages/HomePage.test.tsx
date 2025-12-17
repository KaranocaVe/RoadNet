import { render, screen } from '@testing-library/react'
import { HelmetProvider } from 'react-helmet-async'

import { HomePage } from './HomePage'

test('renders the home title', () => {
  render(
    <HelmetProvider>
      <HomePage />
    </HelmetProvider>,
  )

  expect(screen.getByRole('heading', { name: '开箱即用的项目模板' })).toBeInTheDocument()
})
