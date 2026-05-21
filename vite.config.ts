import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

/** GitHub Pages 项目站：构建时设置 BASE_PATH=/仓库名/ */
const base = process.env.BASE_PATH || '/'

export default defineConfig({
  base,
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/xlsx')) return 'xlsx'
          if (id.includes('node_modules')) return 'vendor'
        },
      },
    },
  },
  server: {
    host: '0.0.0.0',
    port: 5173,
    strictPort: false,
    open: true,
  },
  preview: {
    host: '0.0.0.0',
    port: 4173,
    strictPort: false,
    open: true,
  },
})
