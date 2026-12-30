import { openingSomething } from '@/lib/lock'
import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { get, getSettings, patchSettings, rpc, updateRow } from '@/lib/api'
import { callServer } from '@/lib/billing'
import { fmtTime } from '@/lib/format'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Badge } from '@/components/ui/Badge'
import { DataTable, ErrorText, Field, GoodText, Heading, Loading, Muted, PageIntro, SaveBar, ToggleRow, useLoad, useSave } from '@/components/ui/Kit'

const KINDS = [['daily', 'Morning summary', 'Yesterday’s sales and what needs your attention, just after 7 each morning.'], ['approval', 'Requests to approve'], ['shift', 'Cash shortages'], ['stock', 'Items running low'], ['order', 'Online orders and deliveries'], ['message', 'Messages from your website'], ['job', 'Jobs'], ['booking', 'Bookings and rooms'], ['payment', 'Online payments'], ['customer', 'Customer birthdays'], ['budget', 'Budget warnings'], ['roster', 'Timetable and phones for clocking in'], ['hiring', 'Job applications']]
const PEOPLE = [['customer_receipts', 'Receipts to customers', 'When a sale with a customer phone number is paid.'], ['order_updates', 'Online order updates', 'When an order is accepted, ready or declined.'], ['payment_reminders', 'Payment reminders', 'The day before a debt is due, on the day, and a week after.'], ['booking_messages', 'Booking messages', 'When a booking is made, and a reminder the day before.'], ['staff_payslips', 'Payslip messages to staff', 'When a month’s salary is marked as paid.']]
const EMAILS = [['email_receipts', 'Receipts by email', 'When a sale is paid and the customer has an email address.'], ['email_invoices', 'Invoices by email', 'When you make an invoice for a customer with an email address.']]
const STATE = { queued: ['Waiting', 'warning'], sending: ['Sending', 'warning'], sent: ['Sent', 'success'], failed: ['Failed', 'danger'], expired: ['Not sent', 'neutral'] }

export default function Alerts() {
  const { staff } = useAuth()
  const { data, error, loading, reload } = useLoad(async () => {
    const [{ settings }, t, log, service] = await Promise.all([
      getSettings(staff.tenant_id), get(supabase.from('tenants').select('telegram_chat_id').eq('id', staff.tenant_id).single()), rpc('message_log', { p_tenant_id: staff.tenant_id }),
      callServer('notify', { action: 'status' }).catch(() => ({})),
    ])
    return { notify: settings.notify || {}, telegram: !!t.telegram_chat_id, log, service }
  }, [staff.tenant_id])
  if (loading) return <Loading />
  if (!data) return <ErrorText>{error}</ErrorText>
  return <AlertsForm data={data} reload={reload} />
}

function AlertsForm({ data, reload }) {
  const { staff } = useAuth()
  const { busy, error, save } = useSave()
  const [n, setN] = useState(data.notify)
  const [said, setSaid] = useState(null)
  const { service } = data
  const store = async (next, message = 'Saved.') => { setSaid(null); if (await save(() => patchSettings(staff.tenant_id, { notify: next }))) { setSaid(message); return true } return false }
  const flip = (k, v) => { const next = { ...n, [k]: v }; setN(next); store(next, null) }
  async function connect() {
    openingSomething(); const tab = window.open('', '_blank')
    if (!(await save(async () => { const code = await rpc('telegram_code', { p_tenant_id: staff.tenant_id }); const url = `https://t.me/${service.bot}?start=${code}`; if (tab) tab.location = url; else window.location = url }))) tab?.close()
    else setSaid('In Telegram, press Start. Then come back and refresh this page.')
  }
  const waiting = <Muted>Sellaris has not switched this on yet.</Muted>
  return (
    <div className="max-w-[640px]">
      <PageIntro>Alerts always appear under the bell in Sellaris. You can also get them on your phone or by email.</PageIntro>
      <ErrorText>{error}</ErrorText><GoodText>{said}</GoodText>
      <Heading>Where to send your alerts</Heading>
      <div className="p-4 panel mb-3 flex justify-between items-center gap-3">
        <div className="text-[14.5px]"><div className="font-medium">Telegram</div><Muted>{data.telegram ? 'Connected' : service.telegram ? 'Not connected' : 'Sellaris has not switched this on yet.'}</Muted></div>
        {data.telegram ? <Button size="sm" disabled={busy} onClick={async () => { if (await save(() => updateRow('tenants', staff.tenant_id, { telegram_chat_id: null }))) reload() }}>Disconnect</Button> : service.telegram && service.bot && <Button size="sm" disabled={busy} onClick={connect}>Connect Telegram</Button>}
      </div>
      <form className="p-4 panel mb-7 grid sm:grid-cols-2 gap-4" onSubmit={(e) => { e.preventDefault(); store({ ...n, whatsapp: (n.whatsapp || '').trim(), email: (n.email || '').trim() }) }}>
        <Field label="WhatsApp number" hint={!service.whatsapp && waiting}><Input type="tel" value={n.whatsapp || ''} onChange={(e) => setN({ ...n, whatsapp: e.target.value })} placeholder="0803 000 0000" /></Field>
        <Field label="Email" hint={service.email ? 'If you leave this empty, the morning summary and stock alerts go to the owner’s login email.' : waiting}><Input type="email" value={n.email || ''} onChange={(e) => setN({ ...n, email: e.target.value })} /></Field>
        <div className="sm:col-span-2 -mt-3 flex justify-end items-end gap-2"><Button type="button" variant="ghost" disabled={busy} onClick={async () => { if (await save(() => rpc('send_test_message', { p_tenant_id: staff.tenant_id }))) { setSaid('Test sent. It takes up to a minute.'); reload() } }}>Send a test</Button><SaveBar busy={busy} /></div>
      </form>
      <Heading>What to send you</Heading>
      <div className="mb-7">{KINDS.map(([k, title, desc]) => <ToggleRow key={k} title={title} desc={desc} disabled={busy} checked={n[k] !== false} onChange={(v) => flip(k, v)} />)}</div>
      <Heading>Emails to your customers</Heading>
      <div className="mb-7">{EMAILS.map(([k, title, desc]) => <ToggleRow key={k} title={title} desc={desc} disabled={busy} checked={n[k] === true} onChange={(v) => flip(k, v)} />)}</div>
      <Heading>WhatsApp messages to other people</Heading>
      <p className="text-[14px] text-[var(--ink-text-muted)] mb-3">WhatsApp charges for each message. Only switch these on for people who agreed to get them.</p>
      <div className="mb-7">{PEOPLE.map(([k, title, desc]) => <ToggleRow key={k} title={title} desc={desc} disabled={busy} checked={n[k] === true} onChange={(v) => flip(k, v)} />)}</div>
      <Heading>Latest messages</Heading>
      <DataTable rows={data.log} empty="No messages yet." columns={[
        { label: 'Message', get: (m) => <>{m.body}{m.error && <Muted className="block">{m.error}</Muted>}</> }, { label: 'To', get: (m) => <><span className="capitalize">{m.channel}</span><Muted className="block">{fmtTime(m.created_at)}</Muted></> }, { label: 'Status', get: (m) => <Badge tone={STATE[m.status][1]}>{STATE[m.status][0]}</Badge> },
      ]} />
    </div>
  )
}
