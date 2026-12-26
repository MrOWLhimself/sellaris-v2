import { rpc } from '@/lib/api'
import { fmtTime, whatsappLink } from '@/lib/format'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { linkButton } from '@/components/ShareLink'
import { ErrorText, Loading, Muted, PageIntro, Panel, useLoad, useSave } from '@/components/ui/Kit'

const ABOUT = { sales: 'Wants to try Sellaris', help: 'Needs help', data: 'Asks about their data', delete: 'Wants an account deleted', partner: 'Wants to connect software', other: 'Something else' }
export default function Messages() {
  const { data, error, loading, reload } = useLoad(() => rpc('platform_messages'), [])
  const { busy, error: bad, save } = useSave()
  if (loading && !data) return <Loading />
  return (
    <>
      <PageIntro title="Messages">Sent from the contact page of sellarisapp.com.</PageIntro>
      <ErrorText>{error || bad}</ErrorText>
      {data && !data.length && <Panel className="p-6 text-[14px]">No messages yet.</Panel>}
      <div className="grid gap-3 max-w-[820px]">{(data || []).map((m) => (
        <Panel key={m.id} className={`p-5 ${m.done_at ? 'opacity-60' : ''}`}>
          <div className="flex flex-wrap justify-between gap-2"><div><span className="text-[15px] font-semibold">{m.name}</span><Muted className="block">{fmtTime(m.created_at)}</Muted></div><Badge tone={m.done_at ? 'neutral' : ['delete', 'data'].includes(m.about) ? 'warning' : 'info'}>{ABOUT[m.about]}</Badge></div>
          <p className="text-[14.5px] whitespace-pre-wrap my-3">{m.body}</p>
          <div className="flex flex-wrap gap-2">{m.phone && <a className={linkButton} target="_blank" rel="noreferrer" href={whatsappLink(m.phone, `Hello ${m.name}, this is Sellaris. `)}>WhatsApp {m.phone}</a>}{m.email && <a className={linkButton} href={`mailto:${m.email}`}>{m.email}</a>}<Button size="sm" disabled={busy} onClick={async () => { if (await save(() => rpc('platform_message_done', { p_id: m.id, p_done: !m.done_at }))) reload() }}>{m.done_at ? 'Not answered' : 'Mark answered'}</Button></div>
        </Panel>))}</div>
    </>
  )
}
