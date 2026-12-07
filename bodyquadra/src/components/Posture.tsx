// Schéma animé de la posture (bonhomme en fil de fer), porté depuis Maison 15.
import { useEffect, useMemo, useRef, useState } from 'react'
import { useReducedMotion } from 'framer-motion'
import { AVOID, EXERCISES } from '../data/exercises'

type Pt = [number, number]
type K = Record<string, number | undefined>
interface Anim { kf: K[]; pin?: 'h' | 'a' | 'hip'; px?: number; gr?: 'h' | 'min'; H?: number; T?: number; loop?: 'cycle'; props?: string[] }

const rad = (d: number) => (d * Math.PI) / 180
const vec = (a: number, l: number): Pt => [Math.sin(rad(a)) * l, Math.cos(rad(a)) * l]

function norm(e: K) {
  const t = { tr: 180, hd: 180, th: 0, sh: 0, ua: 0, fa: 0, ...e } as Record<string, number>
  const ft = e.ft ?? t.sh + 90
  const th2 = e.th2 ?? t.th
  const sh2 = e.sh2 ?? t.sh
  const ft2 = e.ft2 ?? (e.sh2 !== undefined ? sh2 + 90 : ft)
  return { tr: t.tr, hd: t.hd, th: t.th, sh: t.sh, ua: t.ua, fa: t.fa, ft, th2, sh2, ft2, ua2: e.ua2 ?? t.ua, fa2: e.fa2 ?? t.fa }
}
type N = ReturnType<typeof norm>

function joints(e: N, f: Anim) {
  const add = (a: Pt, b: Pt): Pt => [a[0] + b[0], a[1] + b[1]]
  const hip: Pt = [0, 0]
  const shd = add(hip, vec(e.tr, 32)), head = add(shd, vec(e.hd, 15))
  const el = add(shd, vec(e.ua, 17)), ha = add(el, vec(e.fa, 16))
  const el2 = add(shd, vec(e.ua2, 17)), ha2 = add(el2, vec(e.fa2, 16))
  const kn = add(hip, vec(e.th, 24)), an = add(kn, vec(e.sh, 24)), to = add(an, vec(e.ft, 8))
  const kn2 = add(hip, vec(e.th2, 24)), an2 = add(kn2, vec(e.sh2, 24)), to2 = add(an2, vec(e.ft2, 8))
  const v: Record<string, Pt> = { hip, shd, head, el, ha, kn, an, to, el2, ha2, kn2, an2, to2 }
  const pin = f.pin === 'h' ? ha : f.pin === 'hip' ? hip : an
  const px = f.px ?? 100
  const dy = f.gr === 'h'
    ? 100 - (f.H ?? 0) - ha[1]
    : 99 - Math.max(...[hip, shd, el, ha, kn, an, to, el2, ha2, kn2, an2, to2].map((p) => p[1]).concat(head[1] + 6))
  const dx = px - pin[0]
  const out: Record<string, Pt> = {}
  Object.keys(v).forEach((k) => { out[k] = [v[k][0] + dx, v[k][1] + dy] })
  return out
}
const lerp = (a: N, b: N, t: number) => {
  const r = {} as N
  ;(Object.keys(a) as (keyof N)[]).forEach((k) => { r[k] = a[k] + (b[k] - a[k]) * t })
  return r
}

// Positions au sol (appui mains) et sur un support
function plank(e: { ua: number; fa: number; knees?: boolean; H?: number; extra?: K }): K {
  const t = 17 * Math.cos(rad(e.ua)) + 16 * Math.cos(rad(e.fa))
  const n = e.knees ? 56 : 80
  const r = (180 * Math.asin(Math.min(0.95, Math.max(0.05, ((e.H ?? 0) + t) / n)))) / Math.PI
  const i = 270 + r
  return { tr: 90 + r, hd: 80 + r, th: i, sh: e.knees ? 270 : i, ft: e.knees ? 270 : i, ua: e.ua, fa: e.fa, ...e.extra }
}
function under(e: { ua: number; fa: number; H: number }): K {
  const t = -(17 * Math.cos(rad(e.ua)) + 16 * Math.cos(rad(e.fa)))
  const n = (180 * Math.asin(Math.min(0.95, Math.max(0.03, (e.H - t) / 80)))) / Math.PI
  return { tr: 270 - n, hd: 270 - n, th: 90 - n, sh: 90 - n, ft: 150, ua: e.ua, fa: e.fa }
}
const ARMS = { ua: 90, fa: 90 }
const kneePush = (u: number, x: K = {}): Anim => ({ pin: 'h', px: 150, gr: 'h', H: 0, kf: [plank({ ua: 0, fa: 0, knees: true, extra: x }), plank({ ua: u, fa: 8, knees: true, extra: x })] })
const fullPush = (u: number): Anim => ({ pin: 'h', px: 150, gr: 'h', H: 0, kf: [plank({ ua: 0, fa: 0 }), plank({ ua: u, fa: 8 })] })
const P0 = plank({ ua: 0, fa: 0 })

const A: Record<string, Anim> = {
  squat: { kf: [{ ...ARMS }, { tr: 142, hd: 160, th: 78, sh: 338, ...ARMS }] },
  squat_trx: { props: ['trx'], kf: [{ tr: 172, ua: 80, fa: 80 }, { tr: 160, hd: 170, th: 80, sh: 345, ua: 100, fa: 100 }] },
  squat_sumo: { kf: [{ th: 340, sh: 0, th2: 20, sh2: 0, ft: 270, ft2: 90, ua: 340, fa: 20, ua2: 20, fa2: 340 }, { th: 290, sh: 0, th2: 70, sh2: 0, ft: 270, ft2: 90, ua: 350, fa: 30, ua2: 10, fa2: 330 }] },
  fente: { kf: [{}, { th: 88, sh: 0, th2: 330, sh2: 255 }] },
  pont: { pin: 'a', px: 150, kf: [{ tr: 270, hd: 270, th: 120, sh: 60, ft: 120, ua: 90, fa: 90 }, { tr: 290, hd: 285, th: 110, sh: 35, ft: 120, ua: 90, fa: 90 }] },
  patineur: { pin: 'hip', kf: [{ tr: 165, hd: 170, th: 15, sh: 350, th2: 300, sh2: 250, ua: 40, fa: 80, ua2: 300, fa2: 330 }, { tr: 165, hd: 170, th2: 15, sh2: 350, th: 300, sh: 250, ua2: 40, fa2: 80, ua: 300, fa: 330 }] },
  pompes_genoux: kneePush(290), pompe_large: kneePush(285), pompe_serree: kneePush(320), pompe_diamant: kneePush(325),
  pompe_trx: { props: ['trx'], kf: [{ tr: 150, hd: 150, th: 330, sh: 330, ft: 330, ua: 60, fa: 60 }, { tr: 142, hd: 142, th: 322, sh: 322, ft: 322, ua: 300, fa: 50 }] },
  rowing_trx: { props: ['trx'], kf: [{ tr: 210, hd: 205, th: 30, sh: 30, ua: 100, fa: 100 }, { tr: 198, hd: 195, th: 18, sh: 18, ua: 285, fa: 80 }] },
  triceps_trx: { props: ['trx'], kf: [{ tr: 150, hd: 150, th: 330, sh: 330, ua: 105, fa: 105 }, { tr: 150, hd: 150, th: 330, sh: 330, ua: 105, fa: 240 }] },
  curl_trx: { props: ['trx'], kf: [{ tr: 210, hd: 205, th: 30, sh: 30, ua: 100, fa: 100 }, { tr: 210, hd: 205, th: 30, sh: 30, ua: 100, fa: 245 }] },
  face_trx: { props: ['trx'], kf: [{ tr: 208, hd: 205, th: 28, sh: 28, ua: 100, fa: 100 }, { tr: 195, hd: 195, th: 15, sh: 15, ua: 260, fa: 240 }] },
  superman: { pin: 'hip', kf: [{ tr: 90, hd: 90, th: 270, sh: 270, ft: 270, ua: 90, fa: 90 }, { tr: 102, hd: 105, th: 258, sh: 258, ft: 250, ua: 118, fa: 118 }] },
  nage: { pin: 'hip', kf: [{ tr: 102, hd: 105, th: 258, sh: 258, ft: 250, ua: 118, fa: 118, ua2: 240, fa2: 240, th2: 268, sh2: 268 }, { tr: 102, hd: 105, th: 268, sh: 268, ft: 260, ua: 240, fa: 240, ua2: 118, fa2: 118, th2: 258, sh2: 258 }] },
  y_t: { pin: 'hip', kf: [{ tr: 90, hd: 90, th: 270, sh: 270, ft: 270, ua: 90, fa: 90 }, { tr: 100, hd: 105, th: 270, sh: 270, ft: 270, ua: 125, fa: 125 }] },
  bird_dog: { pin: 'h', px: 140, gr: 'min', kf: [{ tr: 106, hd: 100, th: 0, sh: 270, ft: 270, ua: 0, fa: 0 }, { tr: 98, hd: 95, th: 0, sh: 270, ft: 270, ua: 90, fa: 90, ua2: 0, fa2: 0, th2: 270, sh2: 270, ft2: 270 }] },
  planche_g: { pin: 'h', px: 140, gr: 'h', H: 0, kf: [plank({ ua: 0, fa: 90, knees: true }), plank({ ua: 0, fa: 90, knees: true, extra: { tr: 105, th: 285 } })] },
  planche_g_up: { pin: 'h', px: 140, gr: 'h', H: 0, kf: [plank({ ua: 0, fa: 90 }), plank({ ua: 0, fa: 90, extra: { tr: 99, th: 279, sh: 279, ft: 279 } })] },
  dead_bug: { pin: 'hip', px: 100, kf: [{ tr: 270, hd: 270, th: 180, sh: 90, ft: 180, ua: 180, fa: 180, th2: 180, sh2: 90, ft2: 180 }, { tr: 270, hd: 270, th: 180, sh: 90, ft: 180, ua: 270, fa: 270, ua2: 180, fa2: 180, th2: 100, sh2: 100, ft2: 160 }] },
  lateral: { pin: 'h', px: 135, gr: 'h', H: 0, kf: [plank({ ua: 0, fa: 90, knees: true, extra: { ua2: 60, fa2: 320 } }), plank({ ua: 0, fa: 90, knees: true, extra: { ua2: 180, fa2: 180 } })] },
  lateral_up: { pin: 'h', px: 140, gr: 'h', H: 0, kf: [plank({ ua: 0, fa: 90, extra: { ua2: 60, fa2: 320 } }), plank({ ua: 0, fa: 90, extra: { ua2: 180, fa2: 180 } })] },
  jacks: { kf: [{ ua: 5, fa: 5 }, { th: 340, sh: 340, th2: 20, sh2: 20, ft: 270, ft2: 90, ua: 215, fa: 215, ua2: 145, fa2: 145 }] },
  mountain: { pin: 'h', px: 150, gr: 'h', H: 0, T: 1.2, kf: [{ ...P0, th2: 55, sh2: 345, ft2: 0 }, { ...P0, th: 55, sh: 345, ft: 0, th2: P0.th, sh2: P0.sh, ft2: P0.ft }] },
  genoux_hauts: { pin: 'a', T: 1.2, kf: [{ th: 85, sh: 5, ft: 90, ua: 300, fa: 330, ua2: 60, fa2: 20 }, { th2: 85, sh2: 5, ft2: 90, ua2: 300, fa2: 330, ua: 60, fa: 20, th: 0, sh: 0 }] },
  burpee: { loop: 'cycle', T: 5, kf: [{ ua: 170, fa: 170 }, { tr: 125, hd: 135, th: 40, sh: 320, ft: 90, ua: 0, fa: 0 }, plank({ ua: 0, fa: 0 }), { tr: 125, hd: 135, th: 40, sh: 320, ft: 90, ua: 0, fa: 0 }] },
  pompe_inclinee: { props: ['chair'], pin: 'h', px: 150, gr: 'h', H: 26, kf: [plank({ ua: 0, fa: 0, H: 26 }), plank({ ua: 290, fa: 8, H: 26 })] },
  dips_chaise: { props: ['chairL'], pin: 'h', px: 95, gr: 'h', H: 26, kf: [{ tr: 183, hd: 175, th: 85, sh: 0, ft: 90, ua: 0, fa: 0 }, { tr: 188, hd: 180, th: 94, sh: 334, ft: 90, ua: 305, fa: 15 }] },
  dips_chaise_up: { props: ['chairL'], pin: 'h', px: 95, gr: 'h', H: 26, kf: [{ tr: 183, hd: 175, th: 62, sh: 62, ft: 90, ua: 0, fa: 0 }, { tr: 188, hd: 180, th: 66, sh: 66, ft: 90, ua: 305, fa: 15 }] },
  rowing_table: { props: ['table'], pin: 'h', px: 78, gr: 'h', H: 42, kf: [under({ ua: 180, fa: 180, H: 42 }), under({ ua: 245, fa: 118, H: 42 })] },
  rowing_sac: { props: ['bag'], kf: [{ tr: 135, hd: 140, th: 12, sh: 350, ua: 0, fa: 0 }, { tr: 135, hd: 140, th: 12, sh: 350, ua: 235, fa: 25 }] },
  curl_sac: { props: ['bag'], kf: [{ ua: 0, fa: 0 }, { ua: 8, fa: 165 }] },
  triceps_sac: { props: ['bag'], kf: [{ ua: 175, fa: 175 }, { ua: 190, fa: 330 }] },
  hollow: { pin: 'hip', kf: [{ tr: 270, hd: 270, th: 90, sh: 90, ft: 90, ua: 270, fa: 270 }, { tr: 252, hd: 262, th: 112, sh: 112, ft: 112, ua: 250, fa: 250 }] },
  hollow_up: { pin: 'hip', kf: [{ tr: 270, hd: 270, th: 90, sh: 90, ft: 90, ua: 270, fa: 270 }, { tr: 252, hd: 262, th: 98, sh: 98, ft: 98, ua: 250, fa: 250 }] },
  planche_taps: { pin: 'h', px: 150, gr: 'h', H: 0, T: 2, kf: [{ ...P0, ua2: 0, fa2: 0 }, { ...P0, ua2: 20, fa2: 200 }] },
}
A.rowing_table_supi = A.rowing_table
A.pompes_genoux_up = fullPush(290)
A.pompe_large_up = fullPush(285)
A.pompe_serree_up = fullPush(320)
A.pompe_diamant_up = fullPush(325)
A.pont_up = { ...A.pont, kf: A.pont.kf.map((e) => ({ ...e, th2: 125, sh2: 125, ft2: 125 })) }
A.rowing_trx_up = A.rowing_trx

const seg = (a: Pt, b: Pt) => `M${a[0].toFixed(1)} ${a[1].toFixed(1)}L${b[0].toFixed(1)} ${b[1].toFixed(1)}`

function sample(f: Anim, t: number) {
  const ks = f.kf.map(norm)
  const n = ks.length
  const T = f.T ?? 3
  if (f.loop === 'cycle') {
    const x = ((t / T) % 1) * n
    const i = Math.floor(x)
    const k = Math.min(1, Math.max(0, (x - i - 0.15) / 0.7))
    return { p: lerp(ks[i], ks[(i + 1) % n], k * k * (3 - 2 * k)), u: i / n, step: i }
  }
  const u = Math.min(1, Math.max(0, ((1 - Math.cos(2 * Math.PI * ((t / T) % 1))) / 2 - 0.1) / 0.8))
  return { p: lerp(ks[0], ks[1], u), u, step: -1 }
}

function Props({ f, k }: { f: Anim; k: Record<string, Pt> }) {
  const first = useMemo(() => joints(norm(f.kf[0]), f), [f])
  const H = f.H ?? 0
  return (
    <>
      {f.props?.map((p) => {
        if (p === 'chair' || p === 'chairL') {
          const x1 = p === 'chair' ? first.ha[0] - 6 : first.ha[0] - 36
          const x2 = p === 'chair' ? first.ha[0] + 34 : first.ha[0] + 6
          return (
            <g key={p} stroke="var(--muted)" strokeWidth="3" strokeLinecap="round" fill="none" opacity=".7">
              <path d={`M${x1} ${100 - H}H${x2}M${x1 + 2} ${100 - H}V100M${x2 - 2} ${100 - H}V100`} />
              {p === 'chairL' && <path d={`M${x1} ${100 - H}V${100 - H - 28}`} />}
            </g>
          )
        }
        if (p === 'table') {
          const x = first.ha[0] + 4
          return (
            <g key={p} stroke="var(--muted)" strokeLinecap="round" fill="none" opacity=".75">
              <path d={`M${x - 78} ${100 - H - 3}H${x}`} strokeWidth="5" />
              <path d={`M${x - 74} ${100 - H}V100M${x - 10} ${100 - H}V100`} strokeWidth="3" />
            </g>
          )
        }
        if (p === 'trx') {
          return (
            <g key={p} stroke="var(--warm)" strokeWidth="2" strokeLinecap="round">
              <path d={seg([k.ha[0], 6], k.ha)} />
              <circle cx={k.ha[0]} cy="6" r="3.5" fill="var(--warm)" />
            </g>
          )
        }
        if (p === 'bag') return <rect key={p} x={k.ha[0] - 6} y={k.ha[1] - 2} width="12" height="17" rx="4" fill="var(--warm)" opacity=".9" />
        return null
      })}
    </>
  )
}

export function PostureFigure({ id, up, mat }: { id: string; up?: boolean; mat?: boolean }) {
  const f = (up && A[id + '_up']) || A[id]
  const reduce = useReducedMotion()
  const [t, setT] = useState(0)
  const raf = useRef(0)
  useEffect(() => {
    if (!f || reduce) return
    const start = performance.now()
    const loop = (now: number) => { setT((now - start) / 1000); raf.current = requestAnimationFrame(loop) }
    raf.current = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf.current)
  }, [f, reduce])
  if (!f) return null

  const figure = (time: number, key: string, dx = 0, sc = 1) => {
    const { p, u, step } = sample(f, time)
    const k = joints(p, f)
    return {
      u, step,
      node: (
        <g key={key} transform={dx || sc !== 1 ? `translate(${dx} ${(1 - sc) * 100}) scale(${sc})` : undefined}>
          <Props f={f} k={k} />
          <g stroke="var(--muted)" strokeWidth="6" strokeLinecap="round" fill="none" opacity=".55">
            <path d={seg(k.hip, k.kn2) + seg(k.kn2, k.an2) + seg(k.an2, k.to2)} />
            <path d={seg(k.shd, k.el2) + seg(k.el2, k.ha2)} />
          </g>
          <g stroke="var(--ink)" strokeWidth="6.5" strokeLinecap="round" strokeLinejoin="round" fill="none">
            <path d={seg(k.hip, k.shd)} />
            <path d={seg(k.hip, k.kn) + seg(k.kn, k.an) + seg(k.an, k.to)} />
            <path stroke="var(--accent)" d={seg(k.shd, k.el) + seg(k.el, k.ha)} />
            <path strokeWidth="3" d={seg(k.shd, k.head)} />
          </g>
          <circle cx={k.head[0]} cy={k.head[1]} r="7.5" fill="var(--ink)" />
        </g>
      ),
    }
  }
  const ground = (
    <>
      <path d="M8 100.5H192" stroke="var(--line)" strokeWidth="2" strokeLinecap="round" />
      {mat && <rect x="30" y="100" width="140" height="4" rx="2" fill="var(--accent)" opacity=".25" />}
    </>
  )
  let body: React.ReactNode
  let tag = ''
  if (reduce) {
    const a = figure(0, 'a', -45, 0.62), b = figure((f.T ?? 3) / 2, 'b', 55, 0.62)
    body = (<>{ground}{a.node}{b.node}
      <text x="45" y="12" fontSize="8" textAnchor="middle" fill="var(--muted)">Départ</text>
      <text x="145" y="12" fontSize="8" textAnchor="middle" fill="var(--muted)">Arrivée</text></>)
  } else {
    const m = figure(t, 'm')
    tag = f.loop === 'cycle' ? `Étape ${m.step + 1} sur ${f.kf.length}` : m.u < 0.2 ? 'Départ' : m.u > 0.8 ? 'Arrivée' : 'Mouvement'
    body = <>{ground}{m.node}</>
  }
  return (
    <div className="posture" role="img" aria-label={`Schéma de la posture : ${tag || 'départ et arrivée'}`}>
      <svg viewBox="0 -20 200 130" aria-hidden="true">{body}</svg>
      {tag && <span className="posture-tag">{tag}</span>}
    </div>
  )
}

export function Posture({ id, up }: { id: string; up?: boolean }) {
  const avoid = AVOID[id]
  return (
    <div className="posture-box">
      <PostureFigure id={id} up={up} mat={EXERCISES[id]?.e === 'Tapis'} />
      {avoid && <p className="avoid"><b>À éviter</b> {avoid}</p>}
    </div>
  )
}
