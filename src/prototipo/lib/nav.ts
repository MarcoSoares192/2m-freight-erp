import { useSyncExternalStore } from 'react'

/** Rotas pelo hash, só com letras, números e hífens: #crm-agenda, #COT-26-0101, #PR-26-0131-carga */
const sub = (f: () => void) => { window.addEventListener('hashchange', f); return () => window.removeEventListener('hashchange', f) }
export const useRoute = () => useSyncExternalStore(sub, () => decodeURIComponent(location.hash.slice(1)) || 'dashboard')
export const go = (to: string) => { location.hash = to }
export const refTarget = (ref: string) => (/^(COT|PR)-/.test(ref) ? ref : '')

export type Dialog =
  | { t: 'deal'; id?: string; clientId?: string } | { t: 'dealView'; id: string } | { t: 'lost'; id: string } | { t: 'activity'; id?: string; clientId?: string; dealId?: string }
  | { t: 'client'; id?: string; onSaved?: (id: string) => void } | { t: 'supplier'; id?: string } | { t: 'sheet'; id: string }
  | { t: 'entry'; id?: string; from?: string; kind?: 'pagar' | 'receber'; processId?: string } | { t: 'settle'; id: string } | { t: 'entryView'; id: string }
  | { t: 'cancel'; id: string } | { t: 'reverse'; id: string; paymentId: string }
  | { t: 'approve'; id: string } | { t: 'refuse'; id: string } | { t: 'summary'; id: string } | { t: 'pickQuote' } | { t: 'advance'; id: string; to: import('./types').ProcessStatus } | { t: 'reset' }
let stack: (Dialog & { k: number })[] = []
let k = 0
const subs = new Set<() => void>()
const emit = () => subs.forEach((f) => f())
export const useDialogs = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f) } }, () => stack)
export const openDialog = (d: Dialog) => { stack = [...stack, { ...d, k: ++k }]; emit() }
export const closeDialog = () => { stack = stack.slice(0, -1); emit() }
export const closeAll = () => { stack = []; emit() }
