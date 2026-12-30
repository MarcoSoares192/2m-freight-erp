import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { viteSingleFile } from 'vite-plugin-singlefile'

// Gera o protótipo em um único HTML, separado do sistema atual (index.html).
export default defineConfig({
  plugins: [react(), viteSingleFile()],
  publicDir: false,
  build: { outDir: 'dist-prototipo', rollupOptions: { input: 'prototipo.html' } },
})
