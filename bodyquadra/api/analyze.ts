// Fonction serverless (Vercel) : POST /api/analyze
import type { VercelRequest, VercelResponse } from '@vercel/node'
import { runAnalysis } from '../server/analyze-core.js'

export const config = { maxDuration: 120 }

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST uniquement' })
  const out = await runAnalysis(req.body)
  res.status(out.status).json(out.body)
}
