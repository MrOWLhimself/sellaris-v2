import { useEffect, useState } from 'react'
import { ImagePlus } from 'lucide-react'
import { shrinkPicture } from '@/lib/image'
import { itemColour } from '@/lib/colour'

const COLOURS = [['#047857', 'Emerald'], ['#6A3CB5', 'Purple'], ['#C0392B', 'Red'], ['#D35400', 'Orange'], ['#B8860B', 'Gold'], ['#2E8B57', 'Green'], ['#1F6F8B', 'Teal'], ['#3F63A8', 'Blue'], ['#8E44AD', 'Violet']]

// The item's picture, or a colour when it has none. The picture is sent only when the item is saved.
export function ItemPicture({ name, value, onChange }) {
  const { representation_type: type, color, image_url: url, file } = value
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const [over, setOver] = useState(false)
  const [preview, setPreview] = useState(null)
  useEffect(() => {
    if (!file) { setPreview(null); return }
    const u = URL.createObjectURL(file); setPreview(u)
    return () => URL.revokeObjectURL(u)
  }, [file])
  const shown = type === 'image' ? preview || url : null
  async function take(f) {
    if (!f) return
    setError(null); setBusy(true)
    try { onChange({ file: await shrinkPicture(f), representation_type: 'image' }) } catch (e) { setError(e.message) } finally { setBusy(false) }
  }
  const pick = () => <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={busy} onChange={(e) => { take(e.target.files?.[0]); e.target.value = '' }} />
  return (
    <div>
      <label onDragOver={(e) => { e.preventDefault(); setOver(true) }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); take(e.dataTransfer.files?.[0]) }}
        className={`relative block w-full aspect-[16/9] sm:aspect-square rounded-[var(--radius)] overflow-hidden cursor-pointer focus-within:ring-4 focus-within:ring-[var(--brand)]/25 ${shown ? '' : `border-2 border-dashed ${over ? 'border-[var(--brand)] bg-[var(--surface-3)]' : 'border-[var(--line-strong)] bg-[var(--surface-2)] hover:border-[var(--brand)]'}`}`}>
        {pick()}
        {shown ? <img src={shown} alt={name ? `Picture of ${name}` : 'Item picture'} className="w-full h-full object-cover" /> : (
          <span className="absolute inset-0 flex flex-col items-center justify-center text-center gap-2 p-4">
            <ImagePlus size={26} className="text-[var(--brand)]" />
            <span className="text-[14px] font-semibold">{busy ? 'Getting it ready…' : 'Add a picture'}</span>
            <span className="text-[13.5px] text-[var(--ink-text-muted)]">JPG or PNG, up to 1 MB. We shrink bigger photos for you.</span>
          </span>
        )}
      </label>
      {shown && <div className="flex gap-4 mt-2.5 text-[14px] font-medium"><label className="text-[var(--brand)] cursor-pointer focus-within:underline">{busy ? 'Getting it ready…' : 'Change picture'}{pick()}</label><button type="button" className="text-[var(--danger)]" onClick={() => onChange({ file: null, image_url: null, representation_type: 'color' })}>Remove</button></div>}
      {error && <p role="alert" className="text-[14px] text-[var(--danger)] mt-2">{error}</p>}
      {!shown && <fieldset className="mt-3"><legend className="text-[14px] text-[var(--ink-text-muted)] mb-2">Or show a colour on the POS</legend>
        <div className="flex flex-wrap gap-2">{COLOURS.map(([hex, label]) => <button key={hex} type="button" aria-label={label} aria-pressed={color === hex} onClick={() => onChange({ color: hex, representation_type: 'color' })} className={`w-7 h-7 rounded-full ${color === hex ? 'ring-2 ring-offset-2 ring-[var(--ink-text)]' : ''}`} style={{ backgroundColor: hex }} />)}</div></fieldset>}
    </div>
  )
}

// The same picture or colour, small, for lists.
export function ItemThumb({ item, className = 'w-10 h-10 text-[15px]' }) {
  return item.representation_type === 'image' && item.image_url
    ? <img src={item.image_url} alt="" loading="lazy" className={`rounded-[var(--radius-sm)] object-cover shrink-0 ${className}`} />
    : <span aria-hidden="true" className={`rounded-[var(--radius-sm)] shrink-0 flex items-center justify-center font-semibold text-white ${className}`} style={{ backgroundColor: itemColour(item) }}>{item.name.charAt(0).toUpperCase()}</span>
}
