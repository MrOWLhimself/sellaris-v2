import { Badge } from '@/components/ui/Badge'
import { BUSINESS_TYPES } from '@/lib/modules'

export const STATES = { open: ['Free access', 'neutral'], trial: ['Trial', 'info'], paid: ['Paid', 'success'], grace: ['Payment due', 'warning'], ended: ['Ended', 'danger'], paused: ['Paused', 'danger'] }
export const StateBadge = ({ state }) => <Badge tone={STATES[state][1]}>{STATES[state][0]}</Badge>
export const typeName = (t) => BUSINESS_TYPES.find((x) => x.value === t)?.label || t
