import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // نستخدم '/' لأن WhiteNoise يخدم ملفات dist/ مباشرة من جذر الموقع
  // /assets/index-xxx.js يُخدَم مباشرة بدون /static/ prefix
  base: '/',
})
