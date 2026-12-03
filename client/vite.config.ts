import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // Запросы сайта на /api/... Vite пересылает на сервер Express (порт 3000).
    // Для браузера это один адрес, поэтому cookie с токеном работает без CORS.
    proxy: { '/api': 'http://localhost:3000' },
  },
})
