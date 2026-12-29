import white from '@/assets/logo-white.png'
import green from '@/assets/logo-green.png'

// White logo on brand green, green logo on light backgrounds.
export function Logo({ white: onDark, className = 'h-8' }) {
  return <img src={onDark ? white : green} alt="Sellaris" className={`w-auto ${className}`} />
}
