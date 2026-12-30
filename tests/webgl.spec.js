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

test('dragging the active glass lens cannot navigate on a phone', async ({page}) => {
  const menu = page.locator('#nav')
  await expect(page.locator('[data-a=quickopen]')).toHaveAttribute('data-glass-ready', '', {timeout:15000})
  const home = menu.getByRole('radio').first()
  const box = await home.boundingBox()
  await page.mouse.move(box.x + 25, box.y + 12)
  await page.mouse.down()
  await page.mouse.move(box.x + 230, box.y + 12, {steps: 6})
  await page.mouse.up()
  await expect(home).toBeChecked()
  await expect(page.locator('#h')).toContainText('Главная')
})
