import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'node:path'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  base: '/',
  server: {
    proxy: {
      // proxy لطلبات الـ API إلى Django
      '/api': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
      // proxy لملفات الـ media (صور الشركات) إلى Django
      '/media': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
      // proxy للوحة إدارة Django — حتى تعمل على http://localhost:5173/admin
      '/admin': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
      // proxy لملفات static (شعارات شركات التوصيل من assets/)
      '/static': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
    },
  },
})
