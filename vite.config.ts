import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'node:path'
import { assistantMiddleware } from './server/assistant.mjs'
import { mandiMiddleware } from './server/mandi.mjs'
import { workflowMiddleware } from './server/workflow.mjs'

export default defineConfig({
  plugins: [react(), tailwindcss(), {
    name: 'server-only-assistant',
    configureServer(server) { server.middlewares.use(assistantMiddleware); server.middlewares.use(mandiMiddleware); server.middlewares.use(workflowMiddleware) },
    configurePreviewServer(server) { server.middlewares.use(assistantMiddleware); server.middlewares.use(mandiMiddleware); server.middlewares.use(workflowMiddleware) },
  }],
  resolve: { alias: { '@': path.resolve(import.meta.dirname, './src') } },
})
