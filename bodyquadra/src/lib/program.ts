import {
  COOLDOWN, EXERCISES, LEVELS, NO_TRX, SESSIONS, STRETCHES, WARMUP, WARMUP_LOW_IMPACT,
  type Equip, type Feel, type Group, type Phase, type SessionId,
} from '../data/exercises'
import type { Duration, Gear, Goal, Profile } from './store'

export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))

const EQUIP_GEAR: Partial<Record<Equip, Gear>> = { Chaise: 'chaise', Table: 'table', 'Sac à dos': 'sac', TRX: 'trx' }

/** L'exercice est-il faisable avec le matériel et sans contrainte articulaire déclarée ? */
export function allowed(id: string, p: Pick<Profile, 'gear' | 'limits'>) {
  const e = EXERCISES[id]
  if (!e) return false
  const need = EQUIP_GEAR[e.e]
  if (need && !p.gear.includes(need)) return false
  return !(e.stress || []).some((l) => p.limits.includes(l))
}

export function whyNot(id: string, p: Pick<Profile, 'gear' | 'limits'>) {
  const e = EXERCISES[id]
  const need = EQUIP_GEAR[e.e]
  if (need && !p.gear.includes(need)) return 'Matériel manquant'
  if ((e.stress || []).some((l) => p.limits.includes(l))) return 'Déconseillé pour toi'
  return ''
}

export const autoLevel = (n: number, adj: number, base: number) => clamp(base + Math.floor(n / 4) + adj, 1, 4)
export const levelOf = (p: Profile) => (p.mode === 'auto' ? autoLevel(p.history.length, p.adj, p.experience) : p.mode)

export const ROUNDS: Record<Duration, number> = { 15: 1, 20: 2, 30: 3, 45: 5 }

const ROTATION: Record<Goal, SessionId[]> = {
  muscle: ['haut', 'bas', 'complet', 'haut', 'bas'],
  tonus: ['complet', 'bas', 'haut', 'cardio'],
  cardio: ['cardio', 'complet', 'bas', 'cardio', 'haut'],
  forme: ['complet', 'cardio', 'bas', 'haut'],
}
export const rotationOf = (p: Profile) => ROTATION[p.goal]
export const nextSession = (p: Profile): SessionId => {
  const r = ROTATION[p.goal]
  return r[p.history.length % r.length]
}

export const priorities = (p: Profile): Group[] => Array.from(new Set([...p.focus, ...p.zones])).slice(0, 4)

/** Liste des 8 exercices d'une séance, adaptée au matériel, aux limitations et aux priorités. */
export function buildList(sid: SessionId, p: Profile): string[] {
  const list: string[] = []
  const pool = Object.keys(EXERCISES).filter((id) => allowed(id, p))
  for (const id of SESSIONS[sid].ex) {
    if (allowed(id, p) && !list.includes(id)) { list.push(id); continue }
    const alt = NO_TRX[id]
    if (alt && allowed(alt, p) && !list.includes(alt)) { list.push(alt); continue }
    const g = EXERCISES[id].g
    const same = pool.filter((x) => EXERCISES[x].g === g && !list.includes(x))
    const any = pool.filter((x) => !list.includes(x))
    const pick = same[0] ?? any[0]
    if (pick) list.push(pick)
  }
  // Priorités : au moins 2 exercices par zone prioritaire, en remplaçant la fin de séance.
  const prio = priorities(p)
  const n = p.history.length
  const count = () => {
    const c: Record<string, number> = {}
    list.forEach((x) => { c[EXERCISES[x].g] = (c[EXERCISES[x].g] || 0) + 1 })
    return c
  }
  for (const z of prio) {
    for (let k = 0; k < 4; k++) {
      const c = count()
      if ((c[z] || 0) >= 2) break
      const cand = pool.filter((x) => EXERCISES[x].g === z && !list.includes(x))
      if (!cand.length) break
      let idx = -1
      for (let i = list.length - 1; i >= 4; i--) {
        const g = EXERCISES[list[i]].g
        if (g !== z && ((c[g] || 0) > 2 || !prio.includes(g))) { idx = i; break }
      }
      if (idx < 0) break
      list[idx] = cand[(n + k) % cand.length]
    }
  }
  return list
}

export function variant(id: string, level: number) {
  const e = EXERCISES[id]
  return level >= 3 && e.up ? { n: e.up.n, c: e.up.c, m: e.m, up: true } : { n: e.n, c: e.c, m: e.m, up: false }
}

export interface PlayStep {
  k: Phase; n: string; d: number; c: string[]; m?: string[]
  x?: string; up?: boolean; r?: number; i?: number; t?: number; rounds?: number
}

export function buildSteps(sid: SessionId, p: Profile, level = levelOf(p)): PlayStep[] {
  const L = LEVELS[level]
  const rounds = ROUNDS[p.duration] ?? 3
  const list = buildList(sid, p)
  const s: PlayStep[] = []
  s.push({ k: 'ready', n: 'Prépare-toi', d: 10, c: ['Place ton tapis et ton matériel', "On commence par l'échauffement"] })
  const soft = p.limits.includes('genoux')
  WARMUP.forEach((w, i) => {
    const step = i === 0 && soft ? WARMUP_LOW_IMPACT : w
    s.push({ k: 'warm', n: step.n, d: p.duration === 15 ? 35 : 50, c: step.c, m: [] })
  })
  for (let r = 1; r <= rounds; r++) {
    list.forEach((x, i) => {
      const v = variant(x, level)
      s.push({ k: 'work', n: v.n, m: v.m, c: v.c, x, up: v.up, d: L.w, r, i: i + 1, t: list.length, rounds })
      if (r !== rounds || i !== list.length - 1) s.push({ k: 'rest', n: 'Repos', c: [], d: L.r, r, i: i + 1, t: list.length, rounds })
    })
  }
  COOLDOWN[sid].forEach((k) => s.push({ k: 'cool', n: STRETCHES[k].n, d: 40, c: STRETCHES[k].c, m: [] }))
  return s
}

export const totalSec = (s: PlayStep[]) => s.reduce((a, b) => a + b.d, 0)
export const minutes = (sec: number) => Math.max(1, Math.round(sec / 60))

/** Enregistre une séance et ajuste le niveau selon le ressenti (2 retours identiques d'affilée). */
export function recordSession(p: Profile, sid: SessionId, level: number, dur: number, feel: Feel | '', ex: string[]) {
  const before = autoLevel(p.history.length, p.adj, p.experience)
  const history = [...p.history, { t: Date.now(), s: sid, l: level, d: Math.round(dur), f: feel, ex }].slice(-1000)
  const n = history.length
  let adj = p.adj
  let lastAdjAt = p.lastAdjAt
  if (p.mode === 'auto' && feel && n - p.lastAdjAt >= 2) {
    const f = history[n - 1].f
    if (f === history[n - 2].f && (f === 'facile' || f === 'dur')) {
      const d = f === 'facile' ? 1 : -1
      if (autoLevel(n, adj + d, p.experience) !== autoLevel(n, adj, p.experience)) adj = clamp(adj + d, -3, 3)
      lastAdjAt = n
    }
  }
  const after = autoLevel(n, adj, p.experience)
  let msg = 'Séance enregistrée. Continue comme ça.'
  if (p.mode !== 'auto') msg = 'Séance enregistrée.'
  else if (after > before) msg = `Niveau ${after} débloqué : efforts plus longs et repos plus courts.`
  else if (after < before) msg = `On allège un peu pour la suite. Niveau ${after}.`
  return { patch: { history, adj, lastAdjAt }, msg }
}

// Dates
export function weekStart(t: number) {
  const d = new Date(t)
  d.setHours(0, 0, 0, 0)
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  return d.getTime()
}
export const fmtDate = (t: number) => new Date(t).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })

/** Semaines consécutives (hors semaine en cours si pas encore atteinte) où l'objectif hebdo est tenu. */
export function streak(p: Profile) {
  const counts = new Map<number, number>()
  p.history.forEach((h) => { const w = weekStart(h.t); counts.set(w, (counts.get(w) || 0) + 1) })
  let w = weekStart(Date.now())
  let n = 0
  if ((counts.get(w) || 0) >= p.freq) n++
  for (;;) {
    const d = new Date(w); d.setDate(d.getDate() - 7); w = d.getTime()
    if ((counts.get(w) || 0) >= p.freq) n++
    else break
  }
  return n
}

export function momentTip(p: Profile) {
  const h = new Date().getHours()
  const slot = h < 11 ? 'matin' : h < 14 ? 'midi' : h < 18 ? 'apres-midi' : 'soir'
  if (p.moment === 'variable') return 'Choisis un créneau de ' + p.duration + ' minutes où tu es tranquille, de préférence pas juste après un repas.'
  if (p.moment === slot) return "C'est ton créneau préféré : bon moment pour lancer ta séance."
  const tips: Record<string, string> = {
    matin: 'Ton créneau, c\'est le matin. Bois un grand verre d\'eau et soigne l\'échauffement, le corps est encore raide.',
    midi: 'Ton créneau, c\'est le midi. Entraîne-toi avant de manger ou au moins 2 heures après.',
    'apres-midi': "Ton créneau, c'est l'après-midi : souvent le moment où le corps est le plus performant.",
    soir: 'Ton créneau, c\'est le soir. Termine au moins 1 heure avant de dormir pour garder un bon sommeil.',
  }
  return tips[p.moment]
}
