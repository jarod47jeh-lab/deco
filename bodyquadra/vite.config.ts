import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Plugin } from 'vite'

// En développement, sert /api/analyze directement depuis Vite (même code que la fonction Vercel).
function devApi(): Plugin {
  return {
    name: 'dev-api',
    configureServer(server) {
      const env = loadEnv('development', process.cwd(), '')
      if (env.ANTHROPIC_API_KEY) process.env.ANTHROPIC_API_KEY = env.ANTHROPIC_API_KEY
      server.middlewares.use('/api/analyze', async (req, res) => {
        let raw = ''
        for await (const chunk of req) raw += chunk
        const { runAnalysis } = await server.ssrLoadModule('/server/analyze-core.ts')
        let body: unknown = null
        try { body = JSON.parse(raw) } catch { /* corps invalide */ }
        const out = await runAnalysis(body)
        res.statusCode = out.status
        res.setHeader('content-type', 'application/json')
        res.end(JSON.stringify(out.body))
      })
    },
  }
}

export default defineConfig({ plugins: [react(), devApi()] })
