// Analyse du bilan photo par Claude. Exécuté côté serveur uniquement (la clé API ne va jamais au navigateur).
import Anthropic from '@anthropic-ai/sdk'

const GOALS: Record<string, string> = {
  muscle: 'prise de muscle', tonus: 'tonification et renforcement', cardio: 'endurance et cardio', forme: 'remise en forme générale',
}
const s = (v: unknown, n = 200) => (typeof v === 'string' ? v.slice(0, n) : '')
const num = (v: unknown) => (typeof v === 'number' && isFinite(v) ? v : 0)

interface Body {
  images?: { data?: string; label?: string }[]
  person?: Record<string, unknown>
  prev?: { date?: string; kg?: number; a?: { corpulence?: string; zones?: { nom: string; niveau: string }[] } } | null
}

export async function runAnalysis(raw: unknown): Promise<{ status: number; body: unknown }> {
  if (!process.env.ANTHROPIC_API_KEY) {
    return { status: 503, body: { error: "L'analyse n'est pas configurée sur ce serveur (clé API manquante)." } }
  }
  const b = (raw || {}) as Body
  const images = (Array.isArray(b.images) ? b.images : [])
    .filter((i) => typeof i?.data === 'string' && i.data.length > 100 && i.data.length < 3_000_000)
    .slice(0, 6)
  if (!images.length) return { status: 400, body: { error: 'Aucune photo reçue.' } }

  const p = b.person || {}
  const sex = p.sex === 'f' ? 'une femme' : p.sex === 'h' ? 'un homme' : 'un adulte'
  const fem = p.sex === 'f'
  const desc = sex + (num(p.age) ? ` de ${num(p.age)} ans` : '') + (num(p.h) ? `, ${num(p.h)} cm` : '') + (num(p.kg) ? `, ${num(p.kg)} kg` : '')
  const list = (v: unknown) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string').slice(0, 6).join(', ') : '')
  let prev = 'Aucun bilan précédent.'
  if (b.prev && b.prev.a) {
    prev = `Bilan précédent du ${s(b.prev.date, 20)}${num(b.prev.kg) ? ', poids ' + num(b.prev.kg) + ' kg' : ''}. Analyse de l'époque : ${s(b.prev.a.corpulence, 500)} Zones : ${(b.prev.a.zones || []).slice(0, 8).map((z) => s(z.nom, 30) + ' ' + s(z.niveau, 20)).join(', ')}.`
  }
  const prompt = [
    `Tu es un coach sportif bienveillant et précis. Tu analyses des photos de suivi de ${s(p.name, 30) || 'la personne'}, ${desc}, qui fait des séances au poids du corps à la maison. Objectif : ${GOALS[s(p.goal, 10)] || 'forme générale'}.`,
    s(p.likes, 240) ? `Activités déjà pratiquées : ${s(p.likes, 240)}. Tiens-en compte pour compléter ce que ${fem ? 'elle' : 'il'} fait déjà.` : '',
    list(p.limits) ? `Zones sensibles déclarées : ${list(p.limits)}. Ne propose rien qui les sollicite fortement.` : '',
    `Contexte : ${num(p.sessions)} séances faites avec l'appli, niveau ${num(p.level)}/4. ${list(p.zones) ? 'Zones choisies par la personne : ' + list(p.zones) + '.' : ''}`,
    prev,
    'Images fournies dans l\'ordre :',
    ...images.map((im, i) => `Image ${i + 1} : ${s(im.label, 60)}`),
    '',
    'Consignes :',
    '- Décris la corpulence de façon qualitative (carrure, répartition de la masse, développement musculaire visible). Aucun pourcentage de masse grasse ni chiffre précis. Aucun diagnostic médical, aucun jugement sur l\'apparence.',
    '- Évalue chaque zone visible parmi : Pectoraux, Épaules, Dos, Bras, Abdos, Jambes, Fessiers. Niveau : a_developper, correct ou bien_developpe.',
    '- Choisis au maximum 2 priorités parmi exactement ces identifiants : jambes, pousser, tirer, gainage, bras, cardio. (pousser = pectoraux, épaules. tirer = dos. bras = biceps, triceps. gainage = abdos, tronc.)',
    '- Si des photos précédentes sont fournies, décris en 2 phrases les changements visibles. Sinon, mets une chaîne vide dans evolution.',
    '- Donne 2 ou 3 conseils concrets et courts pour ajuster les exercices.',
    '- Cette application est réservée aux adultes. Si la personne semble mineure, n\'analyse rien : explique-le dans corpulence et laisse zones et priorites vides.',
    '- Si une photo est inexploitable (floue, mal cadrée, trop sombre), dis-le dans corpulence, laisse zones et priorites vides et explique comment la refaire.',
    `- Tutoie, en français, ton factuel et encourageant${fem ? ', en accordant au féminin' : ''}. Pas d'emojis. Reste neutre sur le poids.`,
    '',
    'Réponds uniquement par un objet JSON, sans texte autour, avec exactement ces clés :',
    '{"corpulence":"2 phrases max","zones":[{"nom":"Pectoraux","niveau":"a_developper","note":"6 à 12 mots"}],"posture":"1 phrase ou chaîne vide","evolution":"...","priorites":["pousser"],"conseils":["..."],"limites":"1 phrase rappelant que c\'est une estimation visuelle"}',
  ].filter(Boolean).join('\n')

  const client = new Anthropic()
  try {
    const msg = await client.beta.messages.create({
      model: 'claude-opus-5-5',
      max_tokens: 16000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      messages: [{
        role: 'user',
        content: [
          ...images.map((im) => ({ type: 'image' as const, source: { type: 'base64' as const, media_type: 'image/jpeg' as const, data: im.data! } })),
          { type: 'text' as const, text: prompt },
        ],
      }],
    } as Parameters<typeof client.beta.messages.create>[0]) as Anthropic.Beta.BetaMessage
    if (msg.stop_reason === 'refusal') return { status: 422, body: { error: "Ces photos n'ont pas pu être analysées. Essaie avec d'autres photos." } }
    const text = msg.content.map((c) => (c.type === 'text' ? c.text : '')).join('')
    const a = text.indexOf('{'), z = text.lastIndexOf('}')
    if (a < 0 || z <= a) return { status: 502, body: { error: 'Réponse illisible. Réessaie.' } }
    return { status: 200, body: { analysis: JSON.parse(text.slice(a, z + 1)) } }
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) return { status: 429, body: { error: 'Trop de demandes. Attends un peu avant de réessayer.' } }
    if (e instanceof Anthropic.AuthenticationError) return { status: 503, body: { error: 'Clé API invalide côté serveur.' } }
    if (e instanceof SyntaxError) return { status: 502, body: { error: 'Réponse illisible. Réessaie.' } }
    return { status: 502, body: { error: "L'analyse a échoué. Réessaie dans un instant." } }
  }
}
