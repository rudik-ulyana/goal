import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './tests',
  webServer: {
    command: 'python3 -m http.server 4181 --bind 127.0.0.1',
    url: 'http://127.0.0.1:4181/',
  },
  use: {
    baseURL: 'http://127.0.0.1:4181/',
    locale: 'ru-RU',
    launchOptions: {
      executablePath: process.env.CHROMIUM_PATH,
      args: ['--disable-webgl'],
    },
  },
})
