import { whatsappLink } from '@/lib/format'
import { Button } from '@/components/ui/Button'
import { Heading, Muted } from '@/components/ui/Kit'
import { QrCode } from '@/components/QrCode'
import { linkButton } from '@/components/ShareLink'

// A public link with its code, for doors, flyers and social pages.
export function ShareBox({ link, title = 'Your link', text }) {
  return (
    <section className="mt-9"><Heading>{title}</Heading>
      <div className="flex flex-wrap items-center gap-5"><QrCode text={link} size={150} label={title} />
        <div className="min-w-0 flex-1"><a href={link} target="_blank" rel="noreferrer" className="text-[13.5px] text-[var(--violet)] break-all">{link}</a><Muted className="block mt-1 mb-3">Share it, or print the code for your door and flyers.</Muted>
          <div className="flex flex-wrap gap-2"><Button size="sm" onClick={() => navigator.clipboard.writeText(link)}>Copy link</Button><a className={linkButton} target="_blank" rel="noreferrer" href={whatsappLink('', `${text} ${link}`)}>Share on WhatsApp</a></div></div></div>
    </section>
  )
}
