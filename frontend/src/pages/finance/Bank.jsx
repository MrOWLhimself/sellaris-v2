import { useMemo, useRef, useState } from 'react'
import { BankLink } from '@/pages/finance/BankLink'
import { useAuth } from '@/context/AuthContext'
import { rpc } from '@/lib/api'
import { fmtDate, naira } from '@/lib/format'
import { readStatement, suggest } from '@/lib/bankCsv'
import { Button } from '@/components/ui/Button'
import { DataTable, ErrorText, GoodText, Heading, Loading, Modal, Muted, PageIntro, useLoad, useSave } from '@/components/ui/Kit'

export default function Bank() {
  const { staff } = useAuth()
  const file = useRef(null)
  const [message, setMessage] = useState(null)
  const [choosing, setChoosing] = useState(null)
  const { busy, error: saveError, save } = useSave()
  const { data, error, loading, reload } = useLoad(() => rpc('bank_unmatched', { p_tenant_id: staff.tenant_id }), [staff.tenant_id])
  const bank = data?.bank || []; const books = data?.books || []
  const pairs = useMemo(() => suggest(data?.bank || [], data?.books || []), [data])
  const count = Object.keys(pairs).length
  async function upload(e) {
    const chosen = e.target.files?.[0]; e.target.value = ''
    if (!chosen) return
    setMessage(null)
    if (await save(async () => {
      const { lines, skipped } = await readStatement(chosen)
      let added = 0
      // One call for the whole file, so repeated rows are counted correctly.
      added = await rpc('import_bank_lines', { p_tenant_id: staff.tenant_id, p_lines: lines })
      setMessage(`${added} new line${added === 1 ? '' : 's'} added.${lines.length - added ? ` ${lines.length - added} were already here.` : ''}${skipped ? ` ${skipped} rows without a date or amount were skipped.` : ''}`)
    })) reload()
  }
  const match = (b, k) => rpc('match_bank_line', { p_id: b.id, p_source: k.source, p_source_id: k.source_id })
  const matchAll = async () => { await save(async () => { for (const b of bank) if (pairs[b.id]) await match(b, pairs[b.id]) }); reload() }
  const one = async (b, k) => { if (await save(() => match(b, k))) { setChoosing(null); reload() } }
  if (loading && !data) return <Loading />
  return (
    <div>
      <PageIntro action={<div className="flex gap-2">{count > 0 && <Button disabled={busy} onClick={matchAll}>Match all suggestions ({count})</Button>}<Button variant="primary" disabled={busy} onClick={() => file.current.click()}>Upload statement (CSV)</Button></div>}>
        Compare your bank statement with what Sellaris recorded. Anything left over is missing on one side.
      </PageIntro>
      <input ref={file} type="file" accept=".csv,text/csv" className="hidden" onChange={upload} />
      <ErrorText>{saveError || error}</ErrorText><GoodText>{message}</GoodText>
      <BankLink onNew={reload} />
      <Heading>On the statement, not matched ({bank.length})</Heading>
      <div className="mb-8"><DataTable rows={bank} empty="Every statement line is matched." columns={[
        { label: 'Date', get: (b) => fmtDate(b.day) }, { label: 'Statement', get: (b) => b.description }, { label: 'Amount', right: true, get: (b) => signed(b.amount) },
        { label: 'Suggested match', get: (b) => (pairs[b.id] ? <span className="flex gap-3 items-center justify-between"><span>{pairs[b.id].memo}<Muted className="block">{fmtDate(pairs[b.id].day)}</Muted></span><Button size="sm" variant="primary" disabled={busy} onClick={() => one(b, pairs[b.id])}>Match</Button></span>
          : <Button size="sm" onClick={() => setChoosing(b)}>Find</Button>) },
      ]} /></div>
      <Heading>In Sellaris, not on the statement ({books.length})</Heading>
      <DataTable rows={books.map((b) => ({ ...b, id: b.source + b.source_id }))} empty="Every bank record is matched." columns={[{ label: 'Date', get: (b) => fmtDate(b.day) }, { label: 'Record', get: (b) => b.memo }, { label: 'Amount', right: true, get: (b) => signed(b.amount) }]} />
      {choosing && (
        <Modal title={`Find ${signed(choosing.amount)}`} onClose={() => setChoosing(null)}>
          <Muted className="block mb-3">{choosing.description}, {fmtDate(choosing.day)}</Muted>
          <DataTable rows={books.filter((b) => Number(b.amount) === Number(choosing.amount)).map((b) => ({ ...b, id: b.source_id }))} onRow={(k) => one(choosing, k)} empty="Nothing in Sellaris has this exact amount. Record it first: as an expense, a bill payment, or in Other money moves." columns={[{ label: 'Record', get: (b) => b.memo }, { label: 'Date', get: (b) => fmtDate(b.day) }]} />
        </Modal>
      )}
    </div>
  )
}
const signed = (n) => `${n < 0 ? '−' : '+'}${naira(Math.abs(n))}`
