import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const isGitHubActions = globalThis.process?.env?.GITHUB_ACTIONS === 'true'
const base = isGitHubActions ? '/AiTravelAPP1.0/' : '/'

// https://vitejs.dev/config/
export default defineConfig({
  base,
  plugins: [react()],
  server: {
    port: 5175,
    host: true
  }
})
