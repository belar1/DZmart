import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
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
      // proxy لملفات static (شعارات شركات التوصيل من assets/)
      '/static': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
    },
  },
})
