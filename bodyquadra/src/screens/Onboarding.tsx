import { useState, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ALL_GROUPS, ZONE_LABEL, type Group, type Limit } from '../data/exercises'
import { EXPERIENCE, GEAR, GOALS, LIMITS, MOMENTS, useStore, type Duration, type Experience, type Gear, type Goal, type Moment, type NewProfile, type Sex } from '../lib/store'
import { ROUNDS, buildList, nextSession, rotationOf } from '../lib/program'
import { SESSIONS, EXERCISES } from '../data/exercises'
import { Icon, cx } from '../components/ui'

export function Options<T extends string | number>({ value, set, items, cols = 1 }: { value: T | null; set: (v: T) => void; items: [T, string, string?][]; cols?: number }) {
  return (
    <div className="opts" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0,1fr))` }} role="radiogroup">
      {items.map(([k, n, d]) => (
        <button key={k} role="radio" aria-checked={value === k} className={cx('opt', value === k && 'on')} onClick={() => set(k)}>
          <b>{n}</b>{d && <span>{d}</span>}
        </button>
      ))}
    </div>
  )
}
export function Multi<T extends string>({ value, set, items, max }: { value: T[]; set: (v: T[]) => void; items: [T, string][]; max?: number }) {
  return (
    <div className="chips">
      {items.map(([k, n]) => (
        <button key={k} className="chip" aria-pressed={value.includes(k)} onClick={() => set(value.includes(k) ? value.filter((x) => x !== k) : [...value, k].slice(max ? -max : undefined))}>{n}</button>
      ))}
    </div>
  )
}

const num = (s: string) => parseFloat(s.replace(',', '.'))
type Draft = Omit<NewProfile, 'age' | 'h' | 'kg' | 'goal' | 'experience'> & { age: string; h: string; kg: string; goal: Goal | null; experience: Experience | null }

export function Onboarding({ onCancel }: { onCancel?: () => void }) {
  const createProfile = useStore((s) => s.createProfile)
  const [i, setI] = useState(0)
  const [dir, setDir] = useState(1)
  const [err, setErr] = useState('')
  const [d, setD] = useState<Draft>({ name: '', sex: 'f', age: '', h: '', kg: '', goal: null, experience: null, freq: 3, duration: 30, gear: ['chaise'], zones: [], limits: [], moment: 'variable', likes: '' })
  const s = <K extends keyof Draft>(k: K, v: Draft[K]) => { setD((x) => ({ ...x, [k]: v })); setErr('') }

  const steps: { title: string; sub?: string; body: ReactNode; ok: () => string }[] = [
    {
      title: 'Bienvenue sur BodyQuadra', sub: 'Ton coach de renforcement à la maison. Quelques questions pour construire un programme qui te ressemble.',
      body: <ul className="bullets"><li>Séances guidées au poids du corps, minuteur et schémas animés</li><li>Niveau qui s'adapte à ton ressenti</li><li>Bilan photo pour cibler les bonnes zones</li></ul>,
      ok: () => '',
    },
    {
      title: 'Comment tu t\'appelles ?',
      body: <input className="field" autoFocus value={d.name} onChange={(e) => s('name', e.target.value)} placeholder="Prénom" maxLength={30} aria-label="Prénom" />,
      ok: () => (d.name.trim() ? '' : 'Entre un prénom.'),
    },
    {
      title: 'Tu es...', sub: 'Pour adapter les consignes et le bilan photo.',
      body: <Options<Sex> value={d.sex} set={(v) => s('sex', v)} items={[['f', 'Une femme'], ['h', 'Un homme'], ['x', 'Je préfère ne pas le dire']]} />,
      ok: () => '',
    },
    {
      title: 'Ton objectif principal',
      body: <Options<Goal> value={d.goal} set={(v) => s('goal', v)} items={(Object.keys(GOALS) as Goal[]).map((k) => [k, GOALS[k].n, GOALS[k].d])} />,
      ok: () => (d.goal ? '' : 'Choisis un objectif.'),
    },
    {
      title: 'Ton niveau actuel',
      body: <Options<Experience> value={d.experience} set={(v) => s('experience', v)} items={([1, 2, 3] as Experience[]).map((k) => [k, EXPERIENCE[k].n, EXPERIENCE[k].d])} />,
      ok: () => (d.experience ? '' : 'Choisis ton niveau.'),
    },
    {
      title: 'Quelques mesures', sub: 'Elles servent au suivi et au bilan photo. Tu pourras les modifier.',
      body: (
        <div className="grid3">
          {([['age', 'Âge', 'numeric'], ['h', 'Taille (cm)', 'numeric'], ['kg', 'Poids (kg)', 'decimal']] as const).map(([k, l, m]) => (
            <label key={k} className="lbl"><span className="small muted">{l}</span>
              <input className="field" type="number" inputMode={m} value={d[k]} onChange={(e) => s(k, e.target.value)} /></label>
          ))}
        </div>
      ),
      ok: () => {
        const a = num(d.age), h = num(d.h), k = num(d.kg)
        if (!(a >= 18 && a <= 100)) return "L'application est réservée aux adultes (18 ans et plus)."
        if (!(h >= 120 && h <= 230)) return 'Entre une taille en cm, par exemple 170.'
        if (!(k >= 30 && k <= 250)) return 'Entre un poids en kg, par exemple 68,5.'
        return ''
      },
    },
    {
      title: 'Ton rythme',
      body: (
        <div className="stack">
          <div className="eyebrow">Séances par semaine</div>
          <Options<number> cols={4} value={d.freq} set={(v) => s('freq', v)} items={[[2, '2'], [3, '3'], [4, '4'], [5, '5']]} />
          <div className="eyebrow">Durée d'une séance</div>
          <Options<Duration> cols={4} value={d.duration} set={(v) => s('duration', v)} items={([15, 20, 30, 45] as Duration[]).map((k) => [k, k + ' min'])} />
          <p className="small muted">{ROUNDS[d.duration]} tour{ROUNDS[d.duration] > 1 ? 's' : ''} de 8 exercices, échauffement et étirements compris.</p>
        </div>
      ),
      ok: () => '',
    },
    {
      title: 'Ton matériel', sub: 'Un tapis suffit. Coche ce que tu as en plus, les exercices s\'adaptent.',
      body: <Multi<Gear> value={d.gear} set={(v) => s('gear', v)} items={(Object.keys(GEAR) as Gear[]).map((k) => [k, GEAR[k]])} />,
      ok: () => '',
    },
    {
      title: 'Zones à travailler en priorité', sub: "Jusqu'à 3. Chaque séance en intègre au moins 2 exercices quand c'est possible.",
      body: <Multi<Group> max={3} value={d.zones} set={(v) => s('zones', v)} items={ALL_GROUPS.map((g) => [g, ZONE_LABEL[g]])} />,
      ok: () => '',
    },
    {
      title: 'Des zones sensibles ?', sub: 'Les exercices qui les sollicitent fortement seront remplacés. En cas de douleur, demande l\'avis d\'un professionnel de santé.',
      body: <Multi<Limit> value={d.limits} set={(v) => s('limits', v)} items={(Object.keys(LIMITS) as Limit[]).map((k) => [k, LIMITS[k]])} />,
      ok: () => '',
    },
    {
      title: 'Quand préfères-tu t\'entraîner ?',
      body: (
        <div className="stack">
          <Options<Moment> cols={2} value={d.moment} set={(v) => s('moment', v)} items={(Object.keys(MOMENTS) as Moment[]).map((k) => [k, MOMENTS[k]])} />
          <label className="lbl"><span className="small muted">Autres activités pratiquées (facultatif)</span>
            <input className="field" value={d.likes} maxLength={240} onChange={(e) => s('likes', e.target.value)} placeholder="Yoga, vélo, course..." /></label>
        </div>
      ),
      ok: () => '',
    },
  ]

  const final = i === steps.length
  const profile = (): NewProfile => ({ ...d, name: d.name.trim(), likes: d.likes.trim(), age: Math.round(num(d.age)), h: Math.round(num(d.h)), kg: Math.round(num(d.kg) * 10) / 10, goal: d.goal!, experience: d.experience! })
  const move = (n: number) => {
    if (n > 0 && !final) { const e = steps[i].ok(); if (e) { setErr(e); return } }
    setDir(n); setErr(''); setI((x) => x + n)
  }

  return (
    <div className="onb">
      <div className="onb-top">
        {i > 0 ? <button className="icon-btn" aria-label="Retour" onClick={() => move(-1)}>{Icon.back}</button> : onCancel ? <button className="icon-btn" aria-label="Annuler" onClick={onCancel}>{Icon.x}</button> : <span className="brand">Body<b>Quadra</b></span>}
        <div className="p-prog"><i style={{ width: (100 * i) / steps.length + '%', background: 'var(--accent)' }} /></div>
        <span className="small muted">{Math.min(i + 1, steps.length + 1)}/{steps.length + 1}</span>
      </div>
      <AnimatePresence mode="wait" custom={dir} initial={false}>
        <motion.section key={i} className="onb-body" initial={{ opacity: 0, x: 30 * dir }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -30 * dir }} transition={{ duration: 0.2 }}>
          {final ? <Summary p={profile()} /> : (
            <>
              <h1>{steps[i].title}</h1>
              {steps[i].sub && <p className="muted">{steps[i].sub}</p>}
              {steps[i].body}
            </>
          )}
          {err && <p className="err" role="alert">{err}</p>}
        </motion.section>
      </AnimatePresence>
      <div className="onb-foot">
        {final
          ? <button className="btn" onClick={() => createProfile(profile())}>C'est parti</button>
          : <button className="btn" onClick={() => move(1)}>{i === 0 ? 'Commencer' : 'Continuer'}</button>}
      </div>
    </div>
  )
}

function Summary({ p }: { p: NewProfile }) {
  const fake = { ...p, id: 'x', createdAt: 0, history: [], adj: 0, lastAdjAt: 0, mode: 'auto' as const, sound: true, focus: [], coach: [], checkins: [] }
  const sid = nextSession(fake)
  const rot = Array.from(new Set(rotationOf(fake)))
  return (
    <>
      <div className="eyebrow">Ton programme</div>
      <h1>{p.name}, voici ton plan</h1>
      <div className="tiles">
        <div className="tile"><b>{p.freq}</b><span>séances / sem.</span></div>
        <div className="tile"><b>{p.duration}</b><span>minutes</span></div>
        <div className="tile"><b>{p.experience}<small>/4</small></b><span>niveau de départ</span></div>
      </div>
      <div className="card">
        <div className="eyebrow">Cycle de séances</div>
        <p>{rot.map((r) => SESSIONS[r].n).join(' · ')}</p>
        {p.zones.length > 0 && <p className="small muted">Priorités : {p.zones.map((z) => ZONE_LABEL[z]).join(', ')}.</p>}
        {p.limits.length > 0 && <p className="small muted">Exercices adaptés pour ménager : {p.limits.map((l) => LIMITS[l].toLowerCase()).join(', ')}.</p>}
      </div>
      <div className="card">
        <div className="eyebrow">Première séance : {SESSIONS[sid].n}</div>
        <ol className="olist">{buildList(sid, fake).map((x) => <li key={x}>{EXERCISES[x].n}</li>)}</ol>
      </div>
      <p className="small muted">Le niveau monte automatiquement toutes les 4 séances et s'ajuste à ton ressenti.</p>
    </>
  )
}
