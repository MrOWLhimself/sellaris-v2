// Shows the app in the language chosen on this device. Phrases live in words.txt; anything not there stays in English.
export const LANGUAGES = [['en', 'English'], ['pcm', 'Naijá (Pidgin)'], ['yo', 'Yorùbá'], ['ha', 'Hausa'], ['ig', 'Igbo']]
const KEY = 'sellaris-language'
let words = null
let shapes = []
const seen = new Map()

export function language() { try { const l = localStorage.getItem(KEY); return LANGUAGES.some(([k]) => k === l) ? l : 'en' } catch { return 'en' } }
export function setLanguage(l) { try { localStorage.setItem(KEY, l) } catch { /* private mode: English stays */ } window.location.reload() }

export function readWords(text, lang) {
  const col = LANGUAGES.findIndex(([k]) => k === lang)
  const plain = new Map(); const forms = []
  for (const line of text.split('\n')) {
    if (!line || line.startsWith('#')) continue
    const cells = line.split(' | ').map((c) => c.trim())
    if (!cells[col]) continue
    if (!cells[0].includes('{}')) { plain.set(cells[0], cells[col]); continue }
    const parts = cells[0].split('{}').map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    forms.push([new RegExp(`^${parts.join('(.+?)')}$`), cells[col]])
  }
  return { plain, forms }
}
export async function startLanguage() {
  const lang = language()
  if (lang === 'en') return
  const r = readWords((await import('./words.txt?raw')).default, lang)
  words = r.plain; shapes = r.forms
  document.documentElement.lang = lang
}
export const translating = () => !!words
export function tr(s) {
  if (!words || typeof s !== 'string') return s
  const known = seen.get(s)
  if (known !== undefined) return known
  const [, before, core, after] = /^(\s*)([\s\S]*?)(\s*)$/.exec(s)
  let out = words.get(core)
  if (out === undefined && /[A-Za-z]{2}/.test(core)) for (const [re, form] of shapes) { const m = re.exec(core); if (m) { let i = 1; out = form.replaceAll('{}', () => m[i++]); break } }
  const answer = out === undefined ? s : before + out + after
  if (seen.size > 3000) seen.clear()
  seen.set(s, answer)
  return answer
}
