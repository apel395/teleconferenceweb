import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/public-feed/kanwil-news': {
        target: 'https://riau.haji.go.id',
        changeOrigin: true,
        rewrite: () => '/api/news?lang=id&limit=8&status=published',
      },
    },
  },
  build: {
    outDir: 'dist',
  },
})
