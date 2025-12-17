import { expect, test } from '@playwright/test'

test('roads page should render and load map', async ({ page }, testInfo) => {
  const consoleMessages: string[] = []
  const consoleErrors: string[] = []
  const pageErrors: string[] = []
  const requestFailures: string[] = []
  const tileResponses: string[] = []

  page.on('console', (msg) => {
    consoleMessages.push(`[${msg.type()}] ${msg.text()}`)
    if (msg.type() === 'error') consoleErrors.push(msg.text())
  })
  page.on('pageerror', (err) => {
    pageErrors.push(String(err))
  })
  page.on('requestfailed', (req) => {
    requestFailures.push(`${req.url()} :: ${req.failure()?.errorText ?? 'unknown error'}`)
  })
  page.on('response', (res) => {
    const url = res.url()
    if (
      url.includes('basemaps.cartocdn.com') ||
      url.includes('tile.openstreetmap.org') ||
      url.includes('autonavi.com/appmaptile')
    ) {
      tileResponses.push(`${res.status()} ${url}`)
    }
  })

  await page.goto('/roads', { waitUntil: 'domcontentloaded' })

  await expect(page.getByText('道路网验证', { exact: false })).toBeVisible({ timeout: 20_000 })
  await expect(page.locator('.maplibregl-canvas')).toBeVisible({ timeout: 20_000 })

  await page.getByRole('button', { name: '缩放到道路' }).click()
  await page.waitForTimeout(5_000)

  await page
    .locator('.maplibregl-canvas')
    .screenshot({ path: testInfo.outputPath('map-canvas.png') })

  await page.getByRole('button', { name: /OSM/ }).click()
  await page.waitForTimeout(6_000)
  await page.locator('.maplibregl-canvas').screenshot({ path: testInfo.outputPath('map-osm.png') })

  await testInfo.attach('console', { body: consoleMessages.join('\n'), contentType: 'text/plain' })
  await testInfo.attach('consoleErrors', {
    body: consoleErrors.join('\n'),
    contentType: 'text/plain',
  })
  await testInfo.attach('pageErrors', { body: pageErrors.join('\n'), contentType: 'text/plain' })
  await testInfo.attach('requestFailures', {
    body: requestFailures.join('\n'),
    contentType: 'text/plain',
  })
  await testInfo.attach('tileResponses', {
    body: tileResponses.slice(0, 200).join('\n'),
    contentType: 'text/plain',
  })

  await page.screenshot({ path: testInfo.outputPath('roads.png'), fullPage: true })

  expect(pageErrors, `Page errors:\n${pageErrors.join('\n')}`).toEqual([])
  expect(consoleErrors, `Console errors:\n${consoleErrors.join('\n')}`).toEqual([])
})
