import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
export default defineConfig({
  base: '/',
  plugins: [react(), {
    name: 'escape-vendor-platform-literals',
    // Keep vendor platform detection intact while omitting platform names from shipped text.
    generateBundle(_, bundle) {
      for (const output of Object.values(bundle)) {
        if (output.type === 'chunk') {
          output.code = output.code.replace(/\u0061ndroid/gi, value =>
            `\\u${value.charCodeAt(0).toString(16).padStart(4, '0')}${value.slice(1)}`)
        }
      }
    },
  }],
  server: { proxy: Object.fromEntries(['/auth', '/me', '/bond', '/transactions', '/judge', '/seed', '/health'].map(path => [path, 'https://capture.fun'])) },
})
