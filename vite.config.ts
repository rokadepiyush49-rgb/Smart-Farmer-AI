import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'node:path'
import { apiMiddleware } from './server/app.mjs'

export default defineConfig({
  plugins: [react(), tailwindcss(), {
    name: 'smart-farmer-api',
    // Same API as the standalone server (server/index.mjs), mounted inside Vite for development.
    configureServer(server) { server.middlewares.use(apiMiddleware) },
    configurePreviewServer(server) { server.middlewares.use(apiMiddleware) },
  }],
  resolve: { alias: { '@': path.resolve(import.meta.dirname, './src') } },
})
