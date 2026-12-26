// React builds every piece of the page through here, so wording is translated in one place.
// Mark anything a person typed (a name, a note) with translate="no" if it must never change.
import { Fragment, jsx as make, jsxs as makeMany } from 'react/jsx-runtime'
import { tr, translating } from '@/i18n'

const SPOKEN = ['placeholder', 'title', 'aria-label', 'alt']
function say(type, props) {
  if (!translating() || typeof type !== 'string' || props.translate === 'no') return props
  const p = { ...props }
  if (typeof p.children === 'string') { if (type === 'option' && p.value === undefined) p.value = p.children; if (type !== 'textarea' && type !== 'style') p.children = tr(p.children) } else if (Array.isArray(p.children)) p.children = p.children.map((c) => (typeof c === 'string' ? tr(c) : c))
  for (const k of SPOKEN) if (typeof p[k] === 'string') p[k] = tr(p[k])
  return p
}
export { Fragment }
export const jsx = (type, props, key) => make(type, say(type, props), key)
export const jsxs = (type, props, key) => makeMany(type, say(type, props), key)
