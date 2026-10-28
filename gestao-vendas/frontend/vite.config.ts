/// <reference types="vitest/config" />
import path from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  define: {
    // Versão exibida em Configurações > Sobre o sistema.
    __APP_VERSION__: JSON.stringify(process.env.npm_package_version ?? '0.1.0'),
  },
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
  build: {
    rollupOptions: {
      output: {
        // Bibliotecas em pedaços próprios: melhor cache entre deploys do app.
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined
          if (/[\\/]node_modules[\\/](react|react-dom|scheduler|react-router|react-router-dom)[\\/]/.test(id)) return 'react'
          if (/[\\/]node_modules[\\/](radix-ui|@radix-ui)[\\/]/.test(id)) return 'radix'
          if (/[\\/]node_modules[\\/](zod|react-hook-form|@hookform)[\\/]/.test(id)) return 'forms'
          if (/[\\/]node_modules[\\/](recharts|d3-[^\\/]+|victory-vendor|@reduxjs|immer|reselect|redux|es-toolkit|decimal\.js-light|eventemitter3)[\\/]/.test(id)) return 'graficos'
          if (/[\\/]node_modules[\\/](react-day-picker|date-fns|@date-fns)[\\/]/.test(id)) return 'calendario'
          return 'vendor'
        },
      },
    },
  },
  server: {
    // Em modo HTTP (VITE_USE_MOCK=false), repassa /api para o NestJS local
    // para que o cookie de sessão fique no mesmo domínio do front.
    proxy: {
      '/api': {
        target: process.env.VITE_API_PROXY_TARGET ?? 'http://localhost:3000',
        changeOrigin: true,
      },
    },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    css: false,
    env: {
      VITE_USE_MOCK: 'true',
    },
  },
})
