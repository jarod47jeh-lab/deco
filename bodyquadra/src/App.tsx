import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { Toaster } from 'sonner'
import type { SessionId } from './data/exercises'
import { useStore } from './lib/store'
import { Player } from './components/Player'
import { ConfirmHost, Icon } from './components/ui'
import { Onboarding } from './screens/Onboarding'
import { Home, Sessions } from './screens/Home'
import { Bilan } from './screens/Bilan'
import { Progress } from './screens/Progress'
import { Nutrition } from './screens/Nutrition'
import { Profile } from './screens/Profile'
import { ProfileChip, newProfileRequest } from './screens/Top'

type Tab = 'home' | 'seances' | 'bilan' | 'nutrition' | 'progres' | 'profil'
const TABS: [Tab, string, React.ReactNode][] = [
  ['home', 'Accueil', Icon.home], ['seances', 'Séances', Icon.list], ['bilan', 'Bilan', Icon.cam], ['nutrition', 'Nutrition', Icon.food],
  ['progres', 'Progrès', Icon.chart], ['profil', 'Profil', Icon.user],
]

export default function App() {
  const active = useStore((s) => s.active)
  const has = useStore((s) => Object.keys(s.users).length > 0)
  const [tab, setTab] = useState<Tab>('home')
  const [play, setPlay] = useState<SessionId | null>(null)
  const [adding, setAdding] = useState(false)
  const view = useRef<HTMLElement>(null)
  newProfileRequest.open = () => setAdding(true)
  const go = (t: Tab) => { setTab(t); view.current?.scrollTo({ top: 0 }); window.scrollTo({ top: 0 }) }
  useEffect(() => { if (active) setAdding(false) }, [active])

  if (!active || adding) {
    return (
      <>
        <Onboarding onCancel={has && active ? () => setAdding(false) : undefined} />
        <ConfirmHost />
      </>
    )
  }

  return (
    <div className="app">
      <nav className="side" aria-label="Navigation">
        <div className="brand logo">Body<b>Quadra</b></div>
        {TABS.map(([k, l, i]) => (
          <button key={k} className="nav" aria-current={tab === k ? 'page' : undefined} onClick={() => go(k)}>{i}<span>{l}</span></button>
        ))}
        <div className="side-foot"><ProfileChip /></div>
      </nav>
      <main className="view" ref={view}>
        <motion.div key={tab + active} className="page" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.18 }}>
          {tab === 'home' && <Home onStart={setPlay} goBilan={() => go('bilan')} />}
          {tab === 'seances' && <Sessions onStart={setPlay} />}
          {tab === 'bilan' && <Bilan />}
          {tab === 'nutrition' && <Nutrition />}
          {tab === 'progres' && <Progress />}
          {tab === 'profil' && <Profile />}
        </motion.div>
      </main>
      <nav className="tabs" aria-label="Navigation">
        {TABS.map(([k, l, i]) => (
          <button key={k} className="tab" aria-current={tab === k ? 'page' : undefined} onClick={() => go(k)}>{i}<span>{l}</span></button>
        ))}
      </nav>
      {play && <Player sid={play} onClose={() => { setPlay(null); go('home') }} />}
      <ConfirmHost />
      <Toaster position="top-center" offset={12} toastOptions={{ style: { fontFamily: 'var(--body)', fontSize: 15 } }} />
    </div>
  )
}
