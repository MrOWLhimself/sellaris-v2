import { createPortal } from 'react-dom'
import { fmtMonth, naira } from '@/lib/format'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Kit'

export const PrintSheet = ({ children }) => createPortal(<div className="print-sheet">{children}</div>, document.body)

export function PayslipDialog({ slip, month, businessName, onClose }) {
  const sheet = <PayslipSheet {...{ slip, month, businessName }} />
  return (
    <Modal title="Payslip" onClose={onClose}>
      {sheet}
      <Button variant="primary" className="w-full mt-5" onClick={() => window.print()}>Print or save as PDF</Button>
      <PrintSheet>{sheet}</PrintSheet>
    </Modal>
  )
}

function PayslipSheet({ slip: s, month, businessName }) {
  const e = s.employee
  const line = (label, v) => Number(v) > 0 && <tr key={label}><td className="py-1.5">{label}</td><td className="text-right tabular-nums">{naira(v)}</td></tr>
  const deductions = Number(s.paye) + Number(s.pension) + Number(s.nhf) + Number(s.loan) + Number(s.other_deduction)
  return (
    <div className="text-[13.5px]">
      <div className="flex justify-between gap-4 mb-4"><div><div className="text-[17px] font-medium">{businessName}</div>Payslip for {fmtMonth(month)}</div>
        <div className="text-right"><div className="font-medium">{e.name}</div>{[e.job_title, e.department].filter(Boolean).join(', ')}</div></div>
      <table className="w-full border-t border-[var(--line-strong)]"><tbody>
        <tr><th colSpan={2} className="text-left font-medium pt-3">Earned</th></tr>
        {line('Basic', s.basic)}{line('Housing', s.housing)}{line('Transport', s.transport)}{line('Other allowances', s.other_allowance)}{line('Bonus', s.bonus)}{Number(s.commission) > 0 && line('Commission', s.commission)}
        <tr className="font-medium border-t border-[var(--line)]"><td className="py-1.5">Gross pay</td><td className="text-right">{naira(s.gross)}</td></tr>
        {deductions > 0 && <tr><th colSpan={2} className="text-left font-medium pt-3">Taken off</th></tr>}
        {line('PAYE tax', s.paye)}{line('Pension', s.pension)}{line('NHF', s.nhf)}{line('Loan repayment', s.loan)}{line('Other deductions', s.other_deduction)}
        <tr className="font-medium text-[17px] border-t border-[var(--line-strong)]"><td className="py-2.5">Pay received</td><td className="text-right">{naira(s.net)}</td></tr>
      </tbody></table>
      <p className="mt-3 text-[12.5px]">{[e.bank_name && `Paid to ${e.bank_name} ${e.bank_account || ''}`, e.tax_id && `Tax ID ${e.tax_id}`, e.pension_pin && `Pension PIN ${e.pension_pin}`].filter(Boolean).join('. ')}</p>
      {Number(s.pension_employer) > 0 && <p className="text-[12.5px]">Your employer also paid {naira(s.pension_employer)} into your pension.</p>}
      {s.note && <p className="text-[12.5px] mt-1">Note: {s.note}</p>}
    </div>
  )
}
