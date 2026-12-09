/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  worker: { format: 'es' },
  // `npm run dev:api` serves functions/ on 8788 via wrangler; Vite forwards /api to it.
  // 127.0.0.1, not localhost: wrangler binds IPv4 only, and Node may resolve localhost to ::1.
  server: { proxy: { '/api': 'http://127.0.0.1:8788' } },
  build: {
    chunkSizeWarningLimit: 700,
    rollupOptions: {
      output: {
        // Split heavy 3D, astronomy, and UI runtime vendors for faster landing load & caching.
        manualChunks: (id) => {
          if (/node_modules[\\/]three/.test(id)) return 'three-core'
          if (/node_modules[\\/]@react-three/.test(id)) return 'r3f'
          if (/node_modules[\\/]astronomy-engine/.test(id)) return 'astronomy'
          if (/node_modules[\\/](glisse|gsap|ogl|@hugeicons)/.test(id)) return 'ui-fx'
          return undefined
        },
      },
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'functions/**/*.test.ts'],
  },
})
