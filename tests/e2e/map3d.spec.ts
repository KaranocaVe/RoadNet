import { expect, test } from '@playwright/test'

test('map3d page should render terrain', async ({ page }, testInfo) => {
  const consoleErrors: string[] = []
  const pageErrors: string[] = []

  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text())
  })
  page.on('pageerror', (err) => {
    pageErrors.push(String(err))
  })

  await page.goto('/map3d', { waitUntil: 'domcontentloaded' })

  await expect(page.getByText('3D 建筑验证', { exact: false })).toBeVisible({ timeout: 20_000 })
  await expect(page.locator('.maplibregl-canvas')).toBeVisible({ timeout: 20_000 })

  await page.waitForFunction(() => {
    const w = window as unknown as {
      __map3d?: { isStyleLoaded?: () => boolean; getTerrain?: () => unknown }
    }
    return Boolean(w.__map3d?.isStyleLoaded?.())
  })

  const terrain = await page.evaluate(() => {
    const w = window as unknown as { __map3d?: { getTerrain?: () => unknown } }
    return w.__map3d?.getTerrain?.() ?? null
  })
  expect(terrain).not.toBeNull()

  await page.waitForTimeout(4_000)
  await page.locator('.maplibregl-canvas').screenshot({ path: testInfo.outputPath('map3d.png') })

  await testInfo.attach('consoleErrors', {
    body: consoleErrors.join('\n'),
    contentType: 'text/plain',
  })
  await testInfo.attach('pageErrors', { body: pageErrors.join('\n'), contentType: 'text/plain' })

  expect(pageErrors, `Page errors:\n${pageErrors.join('\n')}`).toEqual([])
  expect(consoleErrors, `Console errors:\n${consoleErrors.join('\n')}`).toEqual([])
})
