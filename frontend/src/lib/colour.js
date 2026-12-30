// A business picks any colour. We darken it until white words on it are easy to read.
const parts = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
const light = (rgb) => { const [r, g, b] = rgb.map((v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 }); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
const hexOf = (rgb) => `#${rgb.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`
export function brandColours(hex) {
  let c = parts(/^#[0-9a-f]{6}$/i.test(hex || '') ? hex : '#047857')
  while (1.05 / (light(c) + 0.05) < 5) c = c.map((v) => v * 0.94)
  const tint = c.map((v) => v + (255 - v) * 0.92)
  return { '--brand': hexOf(c), '--brand-deep': hexOf(c.map((v) => v * 0.8)), '--brand-bright': hexOf(c), '--fill': hexOf(c), '--fill-hover': hexOf(c.map((v) => v * 0.8)), '--on-fill': '#FFFFFF', '--surface-3': hexOf(tint) }
}

// An item without a picture or a colour of its own takes the tone of its category, so a long menu is easy to scan.
const TONES = ['#047857', '#1D4E5F', '#8A4B1C', '#4E6420', '#7A2E3E', '#7A5B12', '#0F5F66', '#33415C']
const PLAIN = ['#5b3fa6', '#047857']
export function itemColour(item) {
  if (item.color && !PLAIN.includes(item.color.toLowerCase())) return item.color
  const key = String(item.category_id || ''); if (!key) return TONES[0]
  let n = 0; for (const c of key) n = (n * 31 + c.charCodeAt(0)) >>> 0
  return TONES[n % TONES.length]
}
