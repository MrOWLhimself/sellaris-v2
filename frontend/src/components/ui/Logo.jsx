import white from '@/assets/logo-white.png'
import purple from '@/assets/logo-purple.png'

// White logo on brand purple, purple logo on light backgrounds.
export function Logo({ white: onPurple, className = 'h-8' }) {
  return <img src={onPurple ? white : purple} alt="Sellaris" className={`w-auto ${className}`} />
}
