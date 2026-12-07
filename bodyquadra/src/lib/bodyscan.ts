// Analyse du bilan entièrement sur l'appareil : repères du corps (MediaPipe Pose), mensurations et historique d'entraînement.
// Aucune photo n'est envoyée sur un serveur.
import type { PoseLandmarker } from '@mediapipe/tasks-vision'
import { EXERCISES, type Group, type Pose } from '../data/exercises'
import type { Analysis, Measures, Profile, Scan, Zone } from './store'

let lm: Promise<PoseLandmarker> | null = null
function landmarker() {
  if (!lm) {
    lm = (async () => {
      const { FilesetResolver, PoseLandmarker } = await import('@mediapipe/tasks-vision')
      const fs = await FilesetResolver.forVisionTasks('/mediapipe')
      return PoseLandmarker.createFromOptions(fs, {
        baseOptions: { modelAssetPath: '/mediapipe/pose_landmarker_lite.task', delegate: 'CPU' },
        runningMode: 'IMAGE', numPoses: 1,
      })
    })()
    lm.catch(() => { lm = null })
  }
  return lm
}

type P = { x: number; y: number; v: number }
async function detect(blob: Blob): Promise<P[] | null> {
  const bmp = await createImageBitmap(blob)
  try {
    const r = (await landmarker()).detect(bmp)
    const l = r.landmarks[0]
    if (!l) return null
    return l.map((p) => ({ x: p.x * bmp.width, y: p.y * bmp.height, v: p.visibility ?? 1 }))
  } finally { bmp.close() }
}

const deg = (a: P, b: P) => {
  const d = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI
  return Math.abs(d) > 90 ? d - Math.sign(d) * 180 : d
}
const dist = (a: P, b: P) => Math.hypot(a.x - b.x, a.y - b.y)
const ok = (l: P[], ids: number[]) => ids.every((i) => l[i] && l[i].v > 0.5)
const r1 = (n: number) => Math.round(n * 10) / 10
const r2 = (n: number) => Math.round(n * 100) / 100

/** Mesures de posture et de proportions à partir des photos (face, profil, dos). */
export async function scanPhotos(photos: { pose: Pose; blob: Blob }[]): Promise<Scan> {
  const s: Scan = {}
  const front = photos.find((p) => p.pose === 'face') || photos.find((p) => p.pose === 'dos')
  if (front) {
    const l = await detect(front.blob)
    if (l && ok(l, [11, 12, 23, 24])) {
      s.sh = r1(deg(l[11], l[12]))
      s.hip = r1(deg(l[23], l[24]))
      s.ratio = r2(dist(l[11], l[12]) / dist(l[23], l[24]))
    } else s.miss = [...(s.miss || []), front.pose]
  }
  const side = photos.find((p) => p.pose === 'profil')
  if (side) {
    const l = await detect(side.blob)
    // côté le plus visible
    const L = l && (l[7].v + l[11].v + l[23].v >= l[8].v + l[12].v + l[24].v) ? [7, 11, 23] : [8, 12, 24]
    if (l && ok(l, L)) {
      const [ear, sh, hp] = L.map((i) => l[i])
      const dir = Math.sign(l[0].x - ear.x) || 1 // sens du regard
      const torso = dist(sh, hp)
      s.head = r2(((ear.x - sh.x) * dir) / torso)
      s.round = r2(((sh.x - hp.x) * dir) / torso)
    } else s.miss = [...(s.miss || []), 'profil']
  }
  return s
}

const ZONES: [string, Group][] = [['Jambes', 'jambes'], ['Fessiers', 'jambes'], ['Pectoraux', 'pousser'], ['Épaules', 'pousser'], ['Dos', 'tirer'], ['Bras', 'bras'], ['Abdos', 'gainage']]
const LABEL: Record<Group, string> = { jambes: 'jambes', pousser: 'poussée (pectoraux, épaules)', tirer: 'tirage (dos)', bras: 'bras', gainage: 'gainage', cardio: 'cardio' }

export function volume30(p: Profile) {
  const since = Date.now() - 30 * 864e5
  const v: Record<Group, number> = { jambes: 0, pousser: 0, tirer: 0, bras: 0, gainage: 0, cardio: 0 }
  p.history.filter((h) => h.t >= since).forEach((h) => h.ex.forEach((id) => { const g = EXERCISES[id]?.g; if (g) v[g]++ }))
  return v
}

const fmt = (n: number, d = 1) => n.toLocaleString('fr-FR', { maximumFractionDigits: d })
const diff = (a?: number, b?: number) => (a && b ? r1(a - b) : null)

/** Construit le rapport du bilan. */
export function buildReport(p: Profile, kg: number, m: Measures, s: Scan, prev?: { kg: number; m?: Measures; s?: Scan }): Analysis {
  const score: Record<Group, number> = { jambes: 0, pousser: 0, tirer: 0, bras: 0, gainage: 0, cardio: 0 }
  const tips: [number, string][] = []
  const w = kg || p.kg

  // Corpulence
  const parts: string[] = []
  if (w && p.h) {
    const imc = w / (p.h / 100) ** 2
    parts.push(`IMC ${fmt(imc)} : repère général qui ne distingue pas muscle et graisse.`)
  }
  let whtr = 0
  if (m.taille && p.h) {
    whtr = m.taille / p.h
    const z = whtr < 0.5 ? 'dans la zone recommandée (moins de 0,5)' : whtr < 0.6 ? 'un peu au-dessus de la zone recommandée (0,5)' : 'nettement au-dessus de la zone recommandée (0,5)'
    parts.push(`Tour de taille / taille : ${fmt(whtr, 2)}, ${z}.`)
    if (whtr >= 0.5) { score.cardio += whtr >= 0.6 ? 3 : 2; tips.push([5, 'Pour affiner la taille : 2 séances avec du cardio par semaine et 7 000 à 10 000 pas par jour.']) }
  } else parts.push('Ajoute ton tour de taille pour un repère plus parlant que le poids seul.')
  if (s.ratio) parts.push(`Rapport épaules / bassin : ${fmt(s.ratio, 2)}.`)

  // Posture
  const post: string[] = []
  if (s.sh !== undefined) {
    if (Math.abs(s.sh) >= 3) { post.push(`Épaules inclinées d'environ ${fmt(Math.abs(s.sh), 0)}°.`); score.tirer += 1; score.gainage += 1; tips.push([3, "Épaules à des hauteurs différentes : travaille unilatéralement (un bras puis l'autre) et vérifie que tu ne portes pas toujours ton sac du même côté."]) }
    else post.push('Épaules bien alignées.')
  }
  if (s.hip !== undefined) {
    if (Math.abs(s.hip) >= 3) { post.push(`Bassin incliné d'environ ${fmt(Math.abs(s.hip), 0)}°.`); score.gainage += 2; tips.push([3, 'Bassin incliné : ajoute du gainage latéral et des fentes, en répartissant le poids sur les deux pieds au quotidien.']) }
    else post.push('Bassin horizontal.')
  }
  if (s.head !== undefined) {
    if (s.head > 0.25) { post.push('Tête projetée vers l\'avant.'); score.tirer += 2; tips.push([4, "Tête en avant : renforce le haut du dos (nage au sol, superman) et rentre légèrement le menton pendant les exercices."]) }
    else post.push('Tête bien placée au-dessus des épaules.')
  }
  if (s.round !== undefined) {
    if (s.round > 0.15) { post.push('Épaules en avant du bassin, dos un peu arrondi.'); score.tirer += 2; score.gainage += 1; tips.push([4, 'Épaules enroulées : privilégie le tirage (dos) et étire les pectoraux contre un cadre de porte.']) }
    else if (s.round < -0.15) { post.push('Buste en arrière, cambrure marquée.'); score.gainage += 2; tips.push([4, 'Cambrure marquée : travaille le gainage ventre creux et le dead bug pour stabiliser le bassin.']) }
  }
  if (s.miss?.length) post.push(`Corps non détecté entièrement sur : ${s.miss.join(', ')}. Recule pour être visible de la tête aux pieds.`)

  // Proportions
  const female = p.sex === 'f'
  if (s.ratio) {
    const lo = female ? 1.25 : 1.4, hi = female ? 1.45 : 1.6
    if (s.ratio < lo) { score.pousser += 2; score.tirer += 1 }
    else if (s.ratio > hi) score.jambes += 1
  }

  // Équilibre de l'entraînement
  const v = volume30(p)
  const total = Object.values(v).reduce((a, b) => a + b, 0)
  if (total >= 16) {
    (Object.keys(v) as Group[]).forEach((g) => { if (v[g] / total < 0.08) score[g] += 2 })
  }
  if (p.goal === 'muscle') { score.pousser += 1; score.jambes += 1 }
  if (p.goal === 'cardio') score.cardio += 2
  if (p.goal === 'tonus') score.gainage += 1
  if (p.goal === 'forme') score.jambes += 1

  const zones: Zone[] = ZONES.map(([nom, g]) => {
    let n = 2
    const share = total ? v[g] / total : 0
    if (total >= 16) n = share < 0.08 ? 1 : share > 0.22 ? 3 : 2
    if (s.ratio && (nom === 'Épaules' || nom === 'Dos')) { const lo = female ? 1.25 : 1.4; if (s.ratio < lo) n = 1 }
    if (nom === 'Dos' && ((s.head ?? 0) > 0.25 || (s.round ?? 0) > 0.15)) n = 1
    if (nom === 'Abdos' && whtr >= 0.55) n = Math.min(n, 1)
    const notes = [total ? `${v[g]} exercice${v[g] > 1 ? 's' : ''} en 30 jours` : 'Pas encore de séance enregistrée']
    if (nom === 'Dos' && n === 1 && (s.head ?? 0) > 0.25) notes.push('posture à corriger')
    return { nom, niveau: (['a_developper', 'correct', 'bien_developpe'] as const)[n - 1], note: notes.join(', ') + '.' }
  })

  const priorites = (Object.keys(score) as Group[]).filter((g) => score[g] > 0).sort((a, b) => score[b] - score[a]).slice(0, 2)
  priorites.forEach((g) => tips.push([2, `Priorité ${LABEL[g]} : chaque séance en intègre au moins 2 exercices.`]))
  if (!tips.length) tips.push([1, 'Rien de marquant : garde ta régularité et refais un bilan dans 4 semaines.'])

  // Évolution
  const evo: string[] = []
  if (prev) {
    const dk = diff(kg, prev.kg), dt = diff(m.taille, prev.m?.taille)
    if (dk !== null) evo.push(`Poids : ${dk > 0 ? '+' : ''}${fmt(dk)} kg.`)
    if (dt !== null) evo.push(`Tour de taille : ${dt > 0 ? '+' : ''}${fmt(dt)} cm.`)
    for (const [k, l] of [['poitrine', 'Poitrine'], ['bras', 'Bras'], ['cuisse', 'Cuisse'], ['hanches', 'Hanches']] as const) {
      const d = diff(m[k], prev.m?.[k]); if (d) evo.push(`${l} : ${d > 0 ? '+' : ''}${fmt(d)} cm.`)
    }
    if (s.ratio && prev.s?.ratio) { const d = r2(s.ratio - prev.s.ratio); if (Math.abs(d) >= 0.03) evo.push(`Rapport épaules / bassin : ${d > 0 ? '+' : ''}${fmt(d, 2)}.`) }
    if (s.head !== undefined && prev.s?.head !== undefined) { const d = s.head - prev.s.head; if (Math.abs(d) >= 0.08) evo.push(d < 0 ? 'Tête mieux placée qu\'au bilan précédent.' : 'Tête plus en avant qu\'au bilan précédent.') }
    if (!evo.length) evo.push('Pas de mesure comparable avec le bilan précédent. Garde les mêmes conditions pour suivre ton évolution.')
  }

  return {
    corpulence: parts.join(' '),
    zones,
    posture: post.join(' '),
    evolution: evo.join(' '),
    priorites,
    conseils: tips.sort((a, b) => b[0] - a[0]).map((t) => t[1]).filter((x, i, a) => a.indexOf(x) === i).slice(0, 4),
    limites: "Estimation calculée sur ton appareil à partir des repères du corps détectés sur les photos, de tes mensurations et de tes séances. Elle est indicative et ne remplace pas l'avis d'un professionnel.",
  }
}
