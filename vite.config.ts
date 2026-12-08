import tailwindcss from '@tailwindcss/vite'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'
import { kadApi } from './kad-api.ts'

export default defineConfig({
  plugins: [vue(), tailwindcss(), kadApi()],
})
