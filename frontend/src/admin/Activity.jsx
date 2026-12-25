import { rpc } from '@/lib/api'
import { fmtTime } from '@/lib/format'
import { DataTable, ErrorText, Heading, Loading, PageIntro, useLoad } from '@/components/ui/Kit'

export default function Activity() {
  const { data, error, loading } = useLoad(() => rpc('admin_activity'), [])
  if (loading) return <Loading />
  if (!data) return <ErrorText>{error}</ErrorText>
  return (
    <>
      <PageIntro title="Activity">What admins have changed, and problems the app has reported.</PageIntro>
      <Heading>Admin changes</Heading>
      <DataTable rows={data.log} empty="No changes yet." columns={[{ label: 'When', get: (x) => fmtTime(x.created_at) }, { label: 'Admin', get: (x) => x.email || '—' }, { label: 'Business', get: (x) => x.business || 'Whole platform' }, { label: 'Change', get: (x) => x.action }]} />
      <Heading className="mt-8">App problems</Heading>
      <DataTable rows={data.errors} empty="No problems recorded." columns={[{ label: 'When', get: (x) => fmtTime(x.created_at) }, { label: 'Business', get: (x) => x.business || 'Unknown' }, { label: 'Problem', get: (x) => (x.action === 'app_error' ? 'App crashed' : 'Offline sale did not send') }, { label: 'Details', get: (x) => <span className="break-words">{x.details?.message || x.details?.error || JSON.stringify(x.details)}</span> }]} />
    </>
  )
}
