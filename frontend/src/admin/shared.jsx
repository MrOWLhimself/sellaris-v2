import { Badge } from '@/components/ui/Badge'
import { TRADES } from '@/lib/trades'

export const STATES = { open: ['Free access', 'neutral'], trial: ['Trial', 'info'], paid: ['Paid', 'success'], grace: ['Payment due', 'warning'], free: ['Free plan', 'neutral'], ended: ['Ended', 'danger'], paused: ['Paused', 'danger'] }
export const StateBadge = ({ state }) => <Badge tone={STATES[state][1]}>{STATES[state][0]}</Badge>
export const typeName = (t) => TRADES.find(([k]) => k === t)?.[1] || t
