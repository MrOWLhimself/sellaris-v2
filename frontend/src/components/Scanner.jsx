import { useEffect, useRef, useState } from 'react'
import { Modal, ErrorText, Muted } from '@/components/ui/Kit'

export const canScan = () => 'BarcodeDetector' in window && !!navigator.mediaDevices?.getUserMedia

export function Scanner({ onCode, onClose, title }) {
  const video = useRef(null)
  const handler = useRef(onCode)
  handler.current = onCode
  const [error, setError] = useState(null)
  useEffect(() => {
    let stream; let timer; let stopped = false; let last = ''; let lastAt = 0
    ;(async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
        if (stopped) { stream.getTracks().forEach((t) => t.stop()); return }
        video.current.srcObject = stream
        await video.current.play()
        const detector = new window.BarcodeDetector()
        const look = async () => {
          if (stopped) return
          const [hit] = await detector.detect(video.current).catch(() => [])
          // The same code must leave the camera for a moment before it counts again.
          if (hit) {
            if (hit.rawValue !== last || Date.now() - lastAt > 1500) { navigator.vibrate?.(60); handler.current(hit.rawValue) }
            last = hit.rawValue; lastAt = Date.now()
          }
          timer = setTimeout(look, 200)
        }
        look()
      } catch (e) {
        setError(e.name === 'NotAllowedError' ? 'Allow the camera for this site, then try again.' : 'The camera could not be opened.')
      }
    })()
    return () => { stopped = true; clearTimeout(timer); stream?.getTracks().forEach((t) => t.stop()) }
  }, [])
  return (
    <Modal title={title || 'Scan items'} onClose={onClose}>
      <ErrorText>{error}</ErrorText>
      <video ref={video} playsInline muted className="w-full rounded-[var(--radius)] bg-black aspect-[4/3] object-cover" />
      <Muted className="block mt-3">{title ? 'Hold the barcode in view.' : 'Hold a barcode in view. Each scan adds one to the order.'}</Muted>
    </Modal>
  )
}
