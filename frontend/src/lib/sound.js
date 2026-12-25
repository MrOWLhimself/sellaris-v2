// Alert sounds made by the browser itself, so they work offline and need no files.
let ctx = null
const KEY = 'sellaris-sound'
export const soundOn = () => localStorage.getItem(KEY) !== 'off'
export const setSoundOn = (on) => localStorage.setItem(KEY, on ? 'on' : 'off')
const listeners = new Set()
export const onSoundChange = (fn) => { listeners.add(fn); return () => listeners.delete(fn) }
const tell = () => listeners.forEach((f) => f())

// Browsers stay silent until the first tap on the page.
export function wakeSound() {
  const Audio = window.AudioContext || window.webkitAudioContext
  if (!Audio) return
  if (!ctx) { ctx = new Audio(); ctx.onstatechange = tell }
  if (ctx.state !== 'running') ctx.resume().then(tell).catch(() => {})
}
export const soundReady = () => ctx?.state === 'running'

// [start in seconds, pitch, length]
const PATTERNS = {
  new: [[0, 880, 0.16], [0.18, 1175, 0.16], [0.36, 1568, 0.3], [0.8, 880, 0.16], [0.98, 1175, 0.16], [1.16, 1568, 0.4]],
  ready: [[0, 1319, 0.35], [0.38, 988, 0.5], [1.0, 1319, 0.35], [1.38, 988, 0.6]],
  payment: [[0, 1568, 0.1], [0.14, 1568, 0.1], [0.28, 2093, 0.35], [0.8, 1568, 0.1], [0.94, 1568, 0.1], [1.08, 2093, 0.35]],
  late: [[0, 740, 0.28], [0.3, 1047, 0.28], [0.6, 740, 0.28], [0.9, 1047, 0.28], [1.2, 740, 0.28], [1.5, 1047, 0.4]],
}
PATTERNS.returned = PATTERNS.late
export function play(kind) {
  wakeSound()
  if (!soundReady()) return false
  const loud = ctx.createDynamicsCompressor()
  loud.connect(ctx.destination)
  for (const [at, pitch, length] of PATTERNS[kind] || PATTERNS.new) {
    for (const [type, level, ratio] of [['square', 0.35, 1], ['triangle', 0.8, 1], ['sine', 0.35, 2]]) {
      const o = ctx.createOscillator(); const g = ctx.createGain(); const t = ctx.currentTime + at
      o.type = type; o.frequency.value = pitch * ratio
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(level, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + length)
      o.connect(g).connect(loud); o.start(t); o.stop(t + length + 0.05)
    }
  }
  return true
}
