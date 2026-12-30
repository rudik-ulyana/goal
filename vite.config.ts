import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath } from 'node:url'

export default defineConfig({
  plugins: [tailwindcss()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  // GitHub Pages serves the repository directly. Keep both entry pages usable as-is.
  define: { 'process.env.NODE_ENV': JSON.stringify('production') },
  build: {
    outDir: 'assets/glass',
    lib: {
      entry: 'src/tracker.tsx',
      name: 'TrackerGlass',
      formats: ['iife'],
      fileName: () => 'tracker.js',
      cssFileName: 'tracker',
    },
  },
})
