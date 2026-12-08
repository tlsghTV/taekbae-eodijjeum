import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

import aitDevtools from '@apps-in-toss/devtools/unplugin'

// https://vite.dev/config/
export default defineConfig({
  plugins: [aitDevtools.vite(), react()],
  server: {
    // Allow opening the dev server from a phone on the same network (http://<PC IP>:5173)
    host: true,
  },
})
