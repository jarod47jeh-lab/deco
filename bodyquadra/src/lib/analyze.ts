import { ALL_GROUPS, type Group, type Pose } from '../data/exercises'
import type { Analysis, Profile } from './store'
import { levelOf } from './program'
import { getPhoto, toBase64 } from './photos'

const cut = (s: unknown, n: number) => (typeof s === 'string' ? s.slice(0, n) : '')
export function sanitize(a: unknown): Analysis | null {
  if (!a || typeof a !== 'object') return null
  const o = a as Record<string, unknown>
  const lv = ['a_developper', 'correct', 'bien_developpe']
  return {
    corpulence: cut(o.corpulence, 500),
    zones: Array.isArray(o.zones) ? o.zones.slice(0, 8).map((z: Record<string, unknown>) => ({
      nom: cut(z?.nom, 30),
      niveau: (lv.includes(z?.niveau as string) ? z.niveau : 'correct') as Analysis['zones'][0]['niveau'],
      note: cut(z?.note, 160),
    })).filter((z) => z.nom) : [],
    posture: cut(o.posture, 300),
    evolution: cut(o.evolution, 500),
    priorites: Array.isArray(o.priorites) ? (o.priorites.filter((x) => ALL_GROUPS.includes(x as Group)).slice(0, 2) as Group[]) : [],
    conseils: Array.isArray(o.conseils) ? o.conseils.slice(0, 4).map((x) => cut(x, 220)).filter(Boolean) : [],
    limites: cut(o.limites, 240),
  }
}

export async function analyze(me: Profile, photos: { pose: Pose; blob: Blob }[], kg: number): Promise<Analysis> {
  const images: { data: string; label: string }[] = []
  for (const p of photos) images.push({ data: await toBase64(p.blob), label: p.pose + ' (aujourd\'hui)' })
  const prev = me.checkins[me.checkins.length - 1]
  if (prev) {
    for (const pose of ['face', 'profil', 'dos'] as Pose[]) {
      const key = prev.photos[pose]
      if (!key || images.length >= 6) continue
      const b = await getPhoto(key).catch(() => undefined)
      if (b) images.push({ data: await toBase64(b), label: pose + ' (bilan précédent du ' + new Date(prev.t).toLocaleDateString('fr-FR') + ')' })
    }
  }
  const body = {
    images,
    person: {
      name: me.name, sex: me.sex, age: me.age, h: me.h, kg: kg || me.kg, goal: me.goal, likes: me.likes,
      sessions: me.history.length, level: levelOf(me), focus: me.focus, zones: me.zones, limits: me.limits,
    },
    prev: prev?.a ? { date: new Date(prev.t).toLocaleDateString('fr-FR'), kg: prev.kg, a: prev.a } : null,
  }
  let res: Response
  try {
    res = await fetch('/api/analyze', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
  } catch {
    throw new Error("Pas de connexion au serveur d'analyse.")
  }
  const json = await res.json().catch(() => null)
  if (!res.ok) throw new Error(json?.error || "L'analyse n'est pas disponible pour le moment.")
  const a = sanitize(json?.analysis)
  if (!a || !a.corpulence) throw new Error('Réponse incomplète. Réessaie.')
  return a
}
