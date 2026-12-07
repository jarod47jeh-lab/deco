import { useEffect, useRef, useState } from 'react'
import { motion, useInView, useReducedMotion } from 'framer-motion'
import { PolarAngleAxis, PolarGrid, Radar, RadarChart, ResponsiveContainer } from 'recharts'
import { toast } from 'sonner'
import { ALL_GROUPS, POSES, ZONE_LABEL, type Group, type Pose } from '../data/exercises'
import { buildReport, scanPhotos } from '../lib/bodyscan'
import { deletePhoto, getPhoto, savePhoto, shrink } from '../lib/photos'
import { fmtDate, priorities } from '../lib/program'
import { update, useMe, type Analysis, type Checkin, type Measures, type Scan } from '../lib/store'
import { Count, Icon, confirm, cx } from '../components/ui'
import { Multi } from './Onboarding'
import { Top } from './Top'

function usePhoto(key?: string) {
  const [url, setUrl] = useState('')
  useEffect(() => {
    if (!key) return
    let u = ''
    getPhoto(key).then((b) => { if (b) { u = URL.createObjectURL(b); setUrl(u) } }).catch(() => {})
    return () => { if (u) URL.revokeObjectURL(u) }
  }, [key])
  return url
}
function Photo({ k, alt, caption }: { k: string; alt: string; caption?: string }) {
  const url = usePhoto(k)
  return <figure className="pose has">{url && <img src={url} alt={alt} />}{caption && <figcaption className="lbl">{caption}</figcaption>}</figure>
}

export function Bilan() {
  const me = useMe()
  const [pics, setPics] = useState<Partial<Record<Pose, { blob: Blob; url: string }>>>({})
  const [kg, setKg] = useState('')
  const [ms, setMs] = useState<Record<keyof Measures, string>>({ taille: '', hanches: '', poitrine: '', bras: '', cuisse: '' })
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const urls = useRef<string[]>([])
  useEffect(() => () => urls.current.forEach((u) => URL.revokeObjectURL(u)), [])
  const count = Object.keys(pics).length
  const list = me.checkins.slice().reverse()
  const prio = priorities(me)

  const pick = async (pose: Pose, f?: File) => {
    if (!f) return
    try {
      const blob = await shrink(f)
      const url = URL.createObjectURL(blob)
      urls.current.push(url)
      setPics((p) => ({ ...p, [pose]: { blob, url } }))
      setErr('')
    } catch { setErr("Cette photo n'a pas pu être lue. Essaie-en une autre.") }
  }

  const measures = (): Measures => {
    const m: Measures = {}
    for (const k of Object.keys(ms) as (keyof Measures)[]) {
      const v = parseFloat(ms[k].replace(',', '.'))
      if (v >= 15 && v <= 250) m[k] = Math.round(v * 10) / 10
    }
    return m
  }
  const hasMs = Object.values(ms).some((v) => v.trim())

  const save = async () => {
    const photos = POSES.map(([p]) => p).filter((p) => pics[p]).map((p) => ({ pose: p, blob: pics[p]!.blob }))
    const m = measures()
    if (!photos.length && !Object.keys(m).length) return
    setBusy(true); setErr('')
    const v = parseFloat(kg.replace(',', '.'))
    const w = v >= 30 && v <= 250 ? Math.round(v * 10) / 10 : 0
    try {
      let sc: Scan = {}
      if (photos.length) {
        try { sc = await scanPhotos(photos) } catch { setErr("L'analyse des photos n'a pas pu se lancer. Le bilan est enregistré avec tes mensurations.") }
      }
      const prev = me.checkins[me.checkins.length - 1]
      const a = buildReport(me, w, m, sc, prev)
      const keys: Partial<Record<Pose, string>> = {}
      for (const p of photos) keys[p.pose] = await savePhoto(p.blob).catch(() => '') || undefined
      const c: Checkin = { id: Date.now().toString(36), t: Date.now(), kg: w, photos: keys, m, s: sc, a }
      update((p) => {
        const patch: Partial<typeof p> = { checkins: [...p.checkins, c].slice(-60), focus: a.priorites, coach: a.conseils }
        if (w) patch.kg = w
        return patch
      })
      if (a.priorites.length) toast.success('Programme ajusté : focus ' + a.priorites.map((x) => ZONE_LABEL[x]).join(' et ') + '.')
      else toast('Bilan enregistré.')
      setPics({}); setKg(''); setMs({ taille: '', hanches: '', poitrine: '', bras: '', cuisse: '' })
    } catch (e) { setErr((e as Error).message || "Le bilan n'a pas pu être enregistré.") }
    setBusy(false)
  }

  const remove = async (c: Checkin) => {
    if (!(await confirm('Supprimer ce bilan et ses photos ?', 'Supprimer'))) return
    Object.values(c.photos).forEach((k) => k && deletePhoto(k))
    update((p) => ({ checkins: p.checkins.filter((x) => x.id !== c.id) }))
  }

  return (
    <>
      <Top title="Bilan" />
      <div className="cols">
        <div className="col">
          {prio.length > 0 && (
            <section className="note"><b>Zones en priorité</b>
              <span>{prio.map((z) => ZONE_LABEL[z]).join(', ')}. Chaque séance intègre au moins 2 exercices pour ces zones quand c'est possible.</span>
              {me.coach.length > 0 && <ul className="tips">{me.coach.map((c) => <li key={c}>{c}</li>)}</ul>}
              {me.focus.length > 0 && <button className="linkbtn" onClick={() => { update({ focus: [], coach: [] }); toast('Focus du bilan retiré.') }}>Retirer le focus du bilan</button>}
            </section>
          )}
          <section className="card">
            <div className="eyebrow">Mes objectifs de zones</div>
            <p className="small muted">Jusqu'à 3 zones. Elles s'ajoutent aux priorités du bilan photo.</p>
            <Multi<Group> max={3} value={me.zones} set={(v) => update({ zones: v })} items={ALL_GROUPS.map((g) => [g, ZONE_LABEL[g]])} />
          </section>
          <section className="card">
            <div className="eyebrow">Nouveau bilan</div>
            <p className="small muted">3 photos : face, profil, dos. Même endroit et même lumière à chaque fois, debout et détendu, à 2 mètres de l'appareil.</p>
            <div className="poses">
              {POSES.map(([p, l]) => (
                <label key={p} className={cx('pose', pics[p] && 'has')} aria-label={'Photo de ' + l.toLowerCase()}>
                  <input type="file" accept="image/*" hidden onChange={(e) => { pick(p, e.target.files?.[0]); e.target.value = '' }} />
                  {pics[p] ? <><img src={pics[p]!.url} alt={'Aperçu ' + l.toLowerCase()} /><span className="lbl">{l}</span></> : <span className="plus">{Icon.cam}<span>{l}</span></span>}
                </label>
              ))}
            </div>
            <input className="field" type="number" inputMode="decimal" placeholder="Poids du jour en kg (facultatif)" aria-label="Poids du jour en kg" value={kg} onChange={(e) => setKg(e.target.value)} />
            <details className="ex" open={hasMs || undefined}>
              <summary><span><b>Mensurations</b><span className="small muted">Facultatif, en cm. Le tour de taille suffit pour commencer.</span></span></summary>
              <div className="body">
                <div className="grid3">
                  {MEASURES.map(([k, l]) => (
                    <label key={k} className="lbl"><span className="small muted">{l}</span>
                      <input className="field" type="number" inputMode="decimal" value={ms[k]} onChange={(e) => setMs({ ...ms, [k]: e.target.value })} /></label>
                  ))}
                </div>
                <p className="small muted">Mètre ruban à même la peau, sans serrer, le matin. Taille : au niveau du nombril. Bras et cuisse : au plus large, côté droit.</p>
              </div>
            </details>
            <button className="btn" disabled={(!count && !hasMs) || busy} onClick={save}>
              {busy ? <><span className="spin" /><span>Analyse en cours</span></> : <span>Analyser mon bilan</span>}
            </button>
            {err && <p className="err" role="alert">{err}</p>}
            <p className="small muted">Analyse faite sur ton appareil : tes photos ne sont envoyées nulle part. La première analyse télécharge le module de détection (environ 15 Mo), ensuite il fonctionne hors ligne.</p>
          </section>
          <Compare list={me.checkins} />
        </div>
        <div className="col">
          <div className="eyebrow">Historique des bilans</div>
          {!list.length && <p className="empty">Aucun bilan pour l'instant.</p>}
          {list.map((c, i) => (
            <motion.article key={c.id} className="card" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
              <div className="row"><b className="num22">{fmtDate(c.t)}</b><span className="small muted">{c.kg ? c.kg + ' kg' : ''}</span></div>
              {Object.keys(c.photos).length > 0 && (
                <div className="poses">{POSES.filter(([p]) => c.photos[p]).map(([p, l]) => <Photo key={p} k={c.photos[p]!} alt={l} caption={l} />)}</div>
              )}
              {c.m && Object.keys(c.m).length > 0 && <div className="chips">{MEASURES.filter(([k]) => c.m![k]).map(([k, l]) => <span key={k} className="tag big">{l} {c.m![k]} cm</span>)}</div>}
              {c.a && (i === 0 ? <Report a={c.a} prev={list[i + 1]?.a} /> : (
                <details className="ex"><summary><b>Voir le rapport</b></summary><div className="body"><Report a={c.a} prev={list[i + 1]?.a} /></div></details>
              ))}
              <button className="btn ghost small" onClick={() => remove(c)}>Supprimer ce bilan</button>
            </motion.article>
          ))}
        </div>
      </div>
    </>
  )
}

const MEASURES: [keyof Measures, string][] = [['taille', 'Taille'], ['hanches', 'Hanches'], ['poitrine', 'Poitrine'], ['bras', 'Bras'], ['cuisse', 'Cuisse']]

function Compare({ list }: { list: Checkin[] }) {
  if (list.length < 2) return null
  const a = list[0], b = list[list.length - 1]
  const pose = POSES.map(([p]) => p).find((p) => a.photos[p] && b.photos[p])
  if (!pose) return null
  return (
    <section className="card">
      <div className="eyebrow">Avant et maintenant</div>
      <div className="cmp">
        <Photo k={a.photos[pose]!} alt={'Photo du ' + fmtDate(a.t)} caption={fmtDate(a.t) + (a.kg ? ' · ' + a.kg + ' kg' : '')} />
        <Photo k={b.photos[pose]!} alt={'Photo du ' + fmtDate(b.t)} caption={fmtDate(b.t) + (b.kg ? ' · ' + b.kg + ' kg' : '')} />
      </div>
    </section>
  )
}

// ---- Rapport visuel ----
const LEVEL = {
  a_developper: { n: 1, label: 'À développer', color: 'var(--work)' },
  correct: { n: 2, label: 'Correct', color: 'var(--accent)' },
  bien_developpe: { n: 3, label: 'Bien développé', color: 'var(--rest)' },
}
const lvl = (k: string) => LEVEL[k as keyof typeof LEVEL] || LEVEL.correct
const plain = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

type Shape = { t: 'e' | 'r'; p: Record<string, number> }
const E = (cx: number, cy: number, rx: number, ry: number): Shape => ({ t: 'e', p: { cx, cy, rx, ry } })
const R = (x: number, y: number, width: number, height: number, rx: number): Shape => ({ t: 'r', p: { x, y, width, height, rx } })
const ARMS = [R(38, 106, 22, 66, 11), R(140, 106, 22, 66, 11), R(34, 176, 20, 64, 10), R(146, 176, 20, 64, 10)]
const SHOULDERS = [E(62, 88, 17, 15), E(138, 88, 17, 15)]
const FRONT: Record<string, { y: number; s: Shape[] }> = {
  Jambes: { y: 290, s: [R(74, 196, 25, 100, 12), R(101, 196, 25, 100, 12), R(77, 300, 20, 82, 10), R(103, 300, 20, 82, 10)] },
  Bras: { y: 150, s: ARMS }, Abdos: { y: 157, s: [R(82, 124, 36, 66, 14)] },
  Pectoraux: { y: 104, s: [E(85, 104, 19, 17), E(115, 104, 19, 17)] }, 'Épaules': { y: 88, s: SHOULDERS },
}
const BACK: Record<string, { y: number; s: Shape[] }> = {
  Jambes: { y: 290, s: [R(74, 234, 25, 64, 12), R(101, 234, 25, 64, 12), R(77, 300, 20, 82, 10), R(103, 300, 20, 82, 10)] },
  Fessiers: { y: 214, s: [E(86, 214, 22, 20), E(114, 214, 22, 20)] },
  Bras: { y: 150, s: ARMS }, Dos: { y: 134, s: [R(72, 80, 56, 108, 20)] }, 'Épaules': { y: 88, s: SHOULDERS },
}
const BODY = [E(100, 38, 20, 23), R(92, 58, 16, 14, 4), R(64, 76, 72, 122, 22), R(74, 186, 52, 26, 10)]

function Shapes({ list, ...rest }: { list: Shape[] } & Record<string, unknown>) {
  return <>{list.map((s, i) => (s.t === 'e' ? <motion.ellipse key={i} {...s.p} {...rest} /> : <motion.rect key={i} {...s.p} {...rest} />))}</>
}

function Silhouette({ a, side, run }: { a: Analysis; side: 'face' | 'dos'; run: number }) {
  const reduce = useReducedMotion()
  const z: Record<string, string> = {}
  a.zones.forEach((x) => { z[plain(x.nom)] = x.niveau })
  const k = reduce ? 0 : 1
  return (
    <svg viewBox="0 0 200 400" className="sil" role="img" aria-label={'Silhouette ' + (side === 'face' ? 'de face' : 'de dos') + ' avec le niveau de chaque zone'}>
      <defs><linearGradient id="scan" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#7FE0D2" stopOpacity="0" /><stop offset="1" stopColor="#7FE0D2" stopOpacity=".55" /></linearGradient></defs>
      <Shapes list={BODY} fill="rgba(255,255,255,.07)" stroke="rgba(255,255,255,.32)" strokeWidth={1.4} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.5 * k }} />
      {Object.entries(side === 'face' ? FRONT : BACK).map(([name, g]) => {
        const l = z[plain(name)] ? lvl(z[plain(name)]) : null
        const delay = (0.35 + (g.y / 400) * 1.3) * k
        return (
          <g key={name + run}>
            <Shapes list={g.s} fill={l ? l.color : 'rgba(255,255,255,.12)'} stroke="rgba(255,255,255,.55)" strokeWidth={1}
              style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
              initial={{ opacity: 0, scale: 0.6 }}
              animate={{ opacity: l ? (l.n === 1 && !reduce ? [0.9, 0.5, 0.9] : 0.88) : 0.5, scale: 1 }}
              transition={{ opacity: l && l.n === 1 && !reduce ? { delay: delay + 0.5, duration: 2.2, repeat: Infinity } : { delay, duration: 0.35 }, scale: { delay, type: 'spring', stiffness: 260, damping: 18 } }} />
          </g>
        )
      })}
      {!reduce && <motion.rect key={'scan' + run} x={20} width={160} height={28} fill="url(#scan)" initial={{ y: -28, opacity: 1 }} animate={{ y: 400, opacity: [1, 1, 0] }} transition={{ duration: 1.7, ease: 'easeInOut' }} />}
    </svg>
  )
}

function Report({ a, prev }: { a: Analysis; prev?: Analysis }) {
  const ref = useRef<HTMLDivElement>(null)
  const seen = useInView(ref, { once: true, amount: 0.25 })
  const reduce = useReducedMotion()
  const [side, setSide] = useState<'face' | 'dos'>('face')
  const [run, setRun] = useState(0)
  const before: Record<string, number> = {}
  prev?.zones.forEach((z) => { before[plain(z.nom)] = lvl(z.niveau).n })
  const counts = { 1: 0, 2: 0, 3: 0 } as Record<number, number>
  a.zones.forEach((z) => counts[lvl(z.niveau).n]++)
  const radar = a.zones.map((z) => ({ z: z.nom, v: lvl(z.niveau).n }))
  const fade = (i: number) => ({ initial: { opacity: 0, y: reduce ? 0 : 14 }, animate: seen ? { opacity: 1, y: 0 } : {}, transition: { delay: reduce ? 0 : 0.2 + 0.12 * i, duration: 0.4 } })

  return (
    <div ref={ref} className="rep">
      <div className="rep-stage">
        <div className="row rel">
          <div className="seg c2 dark grow" role="group" aria-label="Vue">
            <button aria-pressed={side === 'face'} onClick={() => setSide('face')}>Face</button>
            <button aria-pressed={side === 'dos'} onClick={() => setSide('dos')}>Dos</button>
          </div>
          <button className="icon-btn dark" aria-label="Rejouer l'animation" onClick={() => setRun((x) => x + 1)}>{Icon.replay}</button>
        </div>
        {seen && <motion.div key={side + run} className="rel" initial={{ rotateY: reduce ? 0 : 80, opacity: 0 }} animate={{ rotateY: 0, opacity: 1 }} transition={{ duration: 0.45 }} style={{ perspective: 800 }}><Silhouette a={a} side={side} run={run} /></motion.div>}
        <div className="legend">{Object.values(LEVEL).map((l) => <span key={l.n}><i style={{ background: l.color }} />{l.label}</span>)}</div>
      </div>
      <div className="tiles">
        {[1, 2, 3].map((n) => {
          const l = Object.values(LEVEL).find((x) => x.n === n)!
          return <div key={n} className="tile" style={{ borderTop: '4px solid ' + l.color }}><b>{seen ? <Count value={counts[n]} /> : 0}</b><span>{l.label}</span></div>
        })}
      </div>
      <motion.p className="note" {...fade(1)}>{a.corpulence}</motion.p>
      <div className="stack">
        {a.zones.map((z, i) => {
          const l = lvl(z.niveau), b = before[plain(z.nom)], d = b ? l.n - b : 0
          return (
            <motion.div key={z.nom + run} className="zone" {...fade(2 + 0.5 * i)}>
              <div className="zl"><span>{z.nom}</span><span className="small" style={{ color: l.color, fontWeight: 700 }}>
                {d !== 0 && <span className={'delta ' + (d > 0 ? 'up' : 'down')}>{d > 0 ? '+' + d : d}</span>}{l.label}</span></div>
              <div className="meter"><motion.i style={{ background: l.color }} initial={{ width: 0 }} animate={seen ? { width: (l.n / 3) * 100 + '%' } : {}} transition={{ delay: reduce ? 0 : 0.5 + 0.12 * i, duration: 0.7, ease: 'easeOut' }} /></div>
              {z.note && <span className="small muted">{z.note}</span>}
            </motion.div>
          )
        })}
      </div>
      {radar.length >= 3 && (
        <motion.div className="card" {...fade(3)}>
          <div className="eyebrow">Équilibre du corps</div>
          <div style={{ height: 230 }} role="img" aria-label="Graphique radar du niveau par zone">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={radar} outerRadius="68%">
                <PolarGrid stroke="var(--line)" />
                <PolarAngleAxis dataKey="z" tick={{ fontSize: 12, fill: 'var(--ink)', fontWeight: 600 }} />
                <Radar dataKey="v" stroke="var(--accent)" fill="var(--accent)" fillOpacity={0.35} strokeWidth={2.5} isAnimationActive={!reduce} />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </motion.div>
      )}
      {a.posture && <motion.div className="card" {...fade(4)}><div className="eyebrow">Posture</div><p className="small">{a.posture}</p></motion.div>}
      {a.evolution && <motion.div className="card" {...fade(5)}><div className="eyebrow">Évolution</div><p className="small">{a.evolution}</p></motion.div>}
      {a.priorites.length > 0 && (
        <motion.div className="stack" {...fade(6)}>
          <div className="eyebrow">Zones en priorité</div>
          <div className="chips">{a.priorites.map((p) => <span key={p} className="tag ok big">{ZONE_LABEL[p]}</span>)}</div>
        </motion.div>
      )}
      {a.conseils.length > 0 && (
        <motion.div className="stack" {...fade(7)}>
          <div className="eyebrow">Ajustements</div>
          <div className="snap" role="list">{a.conseils.map((c, i) => <div key={i} className="snapc" role="listitem"><b>{i + 1}</b><p className="small">{c}</p></div>)}</div>
        </motion.div>
      )}
      {a.limites && <p className="small muted">{a.limites}</p>}
    </div>
  )
}
