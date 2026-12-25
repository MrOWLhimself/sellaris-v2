import { supabase } from '@/lib/supabase'

export const MAX_BYTES = 1024 * 1024 // the storage bucket refuses anything larger too
const SIDE = 1000

// Item pictures are never larger than 1 MB. Phone cameras take 3 to 8 MB, so big ones are made smaller here first.
export async function shrinkPicture(file) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new Error('Choose a JPG, PNG or WebP picture.')
  let bitmap
  try { bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' }) } catch { throw new Error('That picture could not be opened. Try another one.') }
  const scale = Math.min(1, SIDE / Math.max(bitmap.width, bitmap.height))
  if (scale === 1 && file.size <= MAX_BYTES) return file
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale); canvas.height = Math.round(bitmap.height * scale)
  const g = canvas.getContext('2d')
  g.fillStyle = '#fff'; g.fillRect(0, 0, canvas.width, canvas.height)
  g.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  for (const quality of [0.86, 0.72, 0.55]) {
    const blob = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', quality))
    if (blob && blob.size <= MAX_BYTES) return new File([blob], 'item.jpg', { type: 'image/jpeg' })
  }
  throw new Error('That picture is larger than 1 MB. Choose a smaller one.')
}

export async function uploadItemPicture(tenantId, file) {
  if (file.size > MAX_BYTES) throw new Error('That picture is larger than 1 MB. Choose a smaller one.')
  const path = `${tenantId}/${crypto.randomUUID()}.${{ 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[file.type]}`
  const { error } = await supabase.storage.from('item-images').upload(path, file, { contentType: file.type, cacheControl: '31536000' })
  if (error) throw new Error('The picture could not be saved. Check the internet and try again.')
  return supabase.storage.from('item-images').getPublicUrl(path).data.publicUrl
}
