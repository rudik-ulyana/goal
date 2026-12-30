import { test, expect } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  // Only test against the local demo data.
  await page.route('https://**/*', route => route.fulfill({ body: '' }))
  page.on('pageerror', error => { throw error })
  await page.goto('/')
})

test('navigation and keyboard selection keep tracker content in sync', async ({page}) => {
  const section = name => page.locator('#nav').getByRole('radio', { name })
  const tabs = page.locator('#sections')
  await section(/Финансы/).click()
  await tabs.getByRole('radio', {name:'Долги'}).press('ArrowRight')
  await expect(tabs.getByRole('radio', {name:'Траты'})).toBeChecked()
  await expect(page.locator('#h')).toContainText('траты')
  await page.getByRole('switch').click()
  await expect(page.locator('html')).toHaveAttribute('data-theme','dark')
  await page.reload()
  await expect(page.getByRole('switch')).toBeChecked()
  await page.locator('[data-a=syncset]').click()
  await page.locator('#syX').click()
  await page.locator('[data-a=pushset]').click()
  await page.locator('#puX').click()
  await page.locator('#fxb').click()
  await page.locator('#fxp').getByRole('radio',{name:'Поиск'}).click()
  await expect(page.locator('#fxfq')).toBeVisible()
})

test('expense form, debt link, persistence and two-step delete', async ({page}) => {
  await page.locator('#nav [role=radio]').filter({hasText:'Финансы'}).click()
  await page.locator('#sections [role=radio]').filter({hasText:'Траты'}).click()
  await page.locator('[data-a=add]').click()
  const modal = page.getByRole('dialog',{name:'Новая трата'})
  await modal.locator('[name=a]').fill('123,50')
  await modal.locator('[name=n]').fill('Проверка формы')
  await modal.locator('[data-a=catf]').click()
  await page.getByRole('button',{name:'Спорт',exact:true}).click()
  await modal.locator('[data-a=calf]').click()
  await page.locator('.cal [data-t]').click()
  await modal.getByRole('switch').click()
  await modal.locator('.debt-choice').click()
  await page.locator('.debt-list button').first().click()
  await modal.locator('#ok').click()
  const expenses = () => page.evaluate(() => JSON.parse(localStorage.getItem('lc-data')).exp)
  const entry = (await expenses()).at(-1)
  expect(entry).toMatchObject({a:123.5,c:'Спорт',n:'Проверка формы',debtId:'t'})
  const row = page.locator('tr').filter({hasText:'Проверка формы'})
  const del = row.locator('[data-a=del]')
  await del.click()
  await expect(del).toContainText('Точно?')
  await del.click()
  expect(await expenses()).not.toContainEqual(entry)
})

test('quick expense can be stored offline and resets its switch', async ({page,context}) => {
  await page.evaluate(async () => {
    localStorage.setItem('lc-data', JSON.stringify({dbt:{src:[{id:'one',n:'Карта'}]}}))
    await navigator.serviceWorker.ready
  })
  await context.setOffline(true)
  await page.goto('/quick.html')
  await page.locator('[data-cat="Спорт"]').click()
  await page.locator('#amount').fill('240')
  await page.getByRole('switch').click()
  await page.locator('[data-debt=one]').click()
  await page.locator('#save[data-glass-host]').click()
  await expect(page.getByRole('switch')).not.toBeChecked()
  await expect(page.locator('#debtWrap')).toBeHidden()
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('lc-outbox'))))
    .toMatchObject([{a:240,c:'Спорт',src:'one'}])
})

test('compact layout keeps every section reachable', async ({page}) => {
  await page.setViewportSize({width:360,height:800})
  for (const section of await page.locator('#nav [role=radio]').all()) {
    await section.click()
    await expect(section).toBeChecked()
    for (const tab of await page.locator('#sections [role=radio]').all()) {
      await tab.click()
      await expect(tab).toBeChecked()
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360)
    }
  }
})

test('a repeating task still saves the selected weekday', async ({page}) => {
  await page.locator('[data-q=task]').click()
  const modal = page.getByRole('dialog',{name:'Новая задача'})
  await modal.locator('[name=x]').fill('Проверить задачи')
  await modal.locator('[data-o=rep]').click()
  await page.locator('.cal [data-v=w]').click()
  const weekday = modal.locator('[data-fwrap=rw]')
  await expect(weekday).toBeVisible()
  await weekday.getByRole('button').click()
  await page.locator('.cal [data-v="2"]').click()
  await modal.locator('#ok').click()
  const task = await page.evaluate(() => JSON.parse(localStorage.getItem('lc-data')).tasks.at(-1))
  expect(task).toMatchObject({x:'Проверить задачи',r:'w',rw:'2'})
})
