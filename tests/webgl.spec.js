import { test, expect } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  // Only test against the local demo data.
  await page.route('https://**/*', route => route.fulfill({ body: '' }))
  page.on('pageerror', error => { throw error })
  await page.goto('/')
})

test.setTimeout(60000)
test.use({
  viewport: {width:390,height:844},
  launchOptions: {executablePath:process.env.CHROMIUM_PATH,args:['--enable-unsafe-swiftshader']},
})
test('renders real glass layers and opens a form', async ({page}) => {
  const button = page.locator('[data-a=qa][data-q=exp]')
  await expect(button).toHaveAttribute('data-glass-ready', '', {timeout:15000})
  await button.click()
  await expect(page.locator('#ok')).toHaveAttribute('data-glass-ready', '', {timeout:15000})
  await page.locator('#no').click()
  await expect(page.locator('.md')).toHaveCount(0)
})
