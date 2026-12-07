import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Feel, Group, Limit, Pose, SessionId } from '../data/exercises'

export type Sex = 'f' | 'h' | 'x'
export type Goal = 'muscle' | 'tonus' | 'cardio' | 'forme'
export type Experience = 1 | 2 | 3
export type Duration = 15 | 20 | 30 | 45
export type Moment = 'matin' | 'midi' | 'apres-midi' | 'soir' | 'variable'
export type Gear = 'chaise' | 'table' | 'sac' | 'trx'

export interface Zone { nom: string; niveau: 'a_developper' | 'correct' | 'bien_developpe'; note: string }
export interface Analysis {
  corpulence: string
  zones: Zone[]
  posture: string
  evolution: string
  priorites: Group[]
  conseils: string[]
  limites: string
}
export interface Measures { taille?: number; hanches?: number; poitrine?: number; bras?: number; cuisse?: number }
/** sh, hip : inclinaison en degrés ; ratio : largeur épaules / bassin ; head, round : avancée de la tête et des épaules rapportée au buste. */
export interface Scan { sh?: number; hip?: number; ratio?: number; head?: number; round?: number; miss?: string[] }
export interface Checkin { id: string; t: number; kg: number; photos: Partial<Record<Pose, string>>; m?: Measures; s?: Scan; a?: Analysis }
/** Journal nutrition d'un jour : verres d'eau, protéines (g), habitudes cochées. */
export interface Day { w: number; p: number; h: string[] }
export interface SessionLog { t: number; s: SessionId; l: number; d: number; f: Feel | ''; ex: string[] }

export interface Profile {
  id: string
  name: string
  sex: Sex
  age: number
  h: number
  kg: number
  goal: Goal
  experience: Experience
  freq: number
  duration: Duration
  gear: Gear[]
  zones: Group[]
  limits: Limit[]
  moment: Moment
  likes: string
  createdAt: number
  // progression
  history: SessionLog[]
  adj: number
  lastAdjAt: number
  mode: 'auto' | 1 | 2 | 3 | 4
  sound: boolean
  // bilan photo
  focus: Group[]
  coach: string[]
  checkins: Checkin[]
  // nutrition (clé : AAAA-MM-JJ)
  days?: Record<string, Day>
}

export type NewProfile = Pick<Profile, 'name' | 'sex' | 'age' | 'h' | 'kg' | 'goal' | 'experience' | 'freq' | 'duration' | 'gear' | 'zones' | 'limits' | 'moment' | 'likes'>

interface State {
  active: string | null
  users: Record<string, Profile>
  createProfile: (p: NewProfile) => string
  switchProfile: (id: string) => void
  deleteProfile: (id: string) => void
  update: (patch: Partial<Profile> | ((p: Profile) => Partial<Profile>)) => void
  importAll: (data: unknown) => boolean
}

const slug = (s: string) => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '').slice(0, 12) || 'profil'

export const useStore = create<State>()(
  persist(
    (set, get) => ({
      active: null,
      users: {},
      createProfile: (p) => {
        const base = slug(p.name)
        const id = get().users[base] ? base + Date.now().toString(36).slice(-4) : base
        const profile: Profile = {
          ...p, id, createdAt: Date.now(),
          history: [], adj: 0, lastAdjAt: 0, mode: 'auto', sound: true,
          focus: [], coach: [], checkins: [],
        }
        set((s) => ({ users: { ...s.users, [id]: profile }, active: id }))
        return id
      },
      switchProfile: (id) => { if (get().users[id]) set({ active: id }) },
      deleteProfile: (id) => set((s) => {
        const users = { ...s.users }
        delete users[id]
        const ids = Object.keys(users)
        return { users, active: s.active === id ? ids[0] ?? null : s.active }
      }),
      update: (patch) => set((s) => {
        if (!s.active) return s
        const cur = s.users[s.active]
        const p = typeof patch === 'function' ? patch(cur) : patch
        return { users: { ...s.users, [s.active]: { ...cur, ...p } } }
      }),
      importAll: (data) => {
        const d = data as { active?: string; users?: Record<string, Profile> }
        if (!d || typeof d !== 'object' || !d.users || typeof d.users !== 'object') return false
        const ids = Object.keys(d.users).filter((k) => d.users![k] && typeof d.users![k].name === 'string')
        if (!ids.length) return false
        const users: Record<string, Profile> = {}
        ids.forEach((k) => { users[k] = { ...d.users![k], id: k } })
        set({ users, active: d.active && users[d.active] ? d.active : ids[0] })
        return true
      },
    }),
    { name: 'bodyquadra.v1', partialize: (s) => ({ active: s.active, users: s.users }) },
  ),
)

export const useMe = () => useStore((s) => (s.active ? s.users[s.active] : null)) as Profile
export const update = (patch: Parameters<State['update']>[0]) => useStore.getState().update(patch)
export const getMe = () => { const s = useStore.getState(); return s.users[s.active!] }

export const GOALS: Record<Goal, { n: string; d: string }> = {
  muscle: { n: 'Prendre du muscle', d: 'Plus de volume sur le haut et le bas du corps.' },
  tonus: { n: 'Me tonifier', d: 'Raffermir, gagner en force et en tenue.' },
  cardio: { n: 'Améliorer mon endurance', d: 'Plus de souffle, plus d\'énergie au quotidien.' },
  forme: { n: 'Me remettre en forme', d: 'Reprendre une activité régulière, en douceur.' },
}
export const EXPERIENCE: Record<Experience, { n: string; d: string }> = {
  1: { n: 'Débutant', d: 'Peu ou pas de renforcement musculaire ces derniers mois.' },
  2: { n: 'Intermédiaire', d: 'Je m\'entraîne de temps en temps.' },
  3: { n: 'Confirmé', d: 'Je m\'entraîne régulièrement depuis plus de 6 mois.' },
}
export const GEAR: Record<Gear, string> = { chaise: 'Chaise stable', table: 'Table solide', sac: 'Sac à dos chargé', trx: 'Sangle TRX' }
export const LIMITS: Record<Limit, string> = { genoux: 'Genoux', dos: 'Bas du dos', epaules: 'Épaules', poignets: 'Poignets' }
export const MOMENTS: Record<Moment, string> = { matin: 'Le matin', midi: 'Le midi', 'apres-midi': "L'après-midi", soir: 'Le soir', variable: 'Ça dépend des jours' }
