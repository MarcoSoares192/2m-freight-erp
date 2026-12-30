import type { Dialog } from '../lib/nav'
import { ActivityDialog, ClientDialog, ClientSheet, DealDialog, DealView, LostDialog, SupplierDialog } from './crm'
import { EntryDialog, EntryViewDialog, ReasonDialog, SettleDialog } from './finance'
import { AdvanceDialog, ApproveDialog, PickQuoteDialog, ResetDialog, SummaryDialog } from './ops'

export function DialogHost({ d }: { d: Dialog }) {
  switch (d.t) {
    case 'deal': return <DealDialog {...d} />
    case 'dealView': return <DealView id={d.id} />
    case 'lost': return <LostDialog id={d.id} />
    case 'refuse': return <LostDialog id={d.id} quote />
    case 'activity': return <ActivityDialog {...d} />
    case 'client': return <ClientDialog {...d} />
    case 'supplier': return <SupplierDialog {...d} />
    case 'sheet': return <ClientSheet {...d} />
    case 'entry': return <EntryDialog {...d} />
    case 'settle': return <SettleDialog {...d} />
    case 'entryView': return <EntryViewDialog {...d} />
    case 'cancel': return <ReasonDialog id={d.id} />
    case 'reverse': return <ReasonDialog id={d.id} paymentId={d.paymentId} />
    case 'approve': return <ApproveDialog {...d} />
    case 'summary': return <SummaryDialog {...d} />
    case 'pickQuote': return <PickQuoteDialog />
    case 'advance': return <AdvanceDialog {...d} />
    case 'reset': return <ResetDialog />
  }
}
