import { getMe } from './store'

let ctx: AudioContext | null = null
let lock: { release: () => Promise<void> } | null = null

export function initAudio() {
  try {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    if (!ctx) ctx = new AC()
    if (ctx.state === 'suspended') ctx.resume()
  } catch { /* audio indisponible */ }
}

export function beep(freq: number, ms: number) {
  if (!getMe()?.sound) return
  try {
    if (ctx) {
      const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime
      o.type = 'sine'; o.frequency.value = freq
      o.connect(g); g.connect(ctx.destination)
      g.gain.setValueAtTime(1e-4, t)
      g.gain.exponentialRampToValueAtTime(0.3, t + 0.01)
      g.gain.exponentialRampToValueAtTime(1e-4, t + ms / 1000)
      o.start(t); o.stop(t + ms / 1000 + 0.03)
    }
  } catch { /* ignore */ }
  try { navigator.vibrate?.(ms > 200 ? [150] : 35) } catch { /* ignore */ }
}

export async function keepAwake() {
  try {
    const wl = (navigator as unknown as { wakeLock?: { request: (t: string) => Promise<typeof lock> } }).wakeLock
    lock = (await wl?.request('screen')) ?? null
  } catch { /* ignore */ }
}
export function releaseAwake() { try { lock?.release() } catch { /* ignore */ } lock = null }
