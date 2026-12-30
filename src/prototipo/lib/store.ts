import { useSyncExternalStore } from 'react'
import type { Activity, Client, Deal, Entry, Payment, Process, ProcessStatus, Quote, Stage, State, Supplier } from './types'
import { addDays, money, round2, today } from './format'
import { buildFromQuote, isOpenDeal, MODALS, priceQuote, PROCESS_STATUS, STAGES } from './rules'
import { chargeId, suggestCharges } from './tariffs'
import { seed } from './seed'

const KEY = 'erp2m-prototipo-v2'
const load = (): State => {
  try { const s = localStorage.getItem(KEY); if (s) return JSON.parse(s) as State } catch { /* sem armazenamento: segue em memória */ }
  return seed()
}
let state = load()
const subs = new Set<() => void>()
let timer = 0
const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(state)) } catch { /* idem */ } }
if (typeof window !== 'undefined') window.addEventListener('pagehide', persist)
export const get = () => state
function set(next: State) {
  state = next
  subs.forEach((f) => f())
  if (typeof window !== 'undefined') { clearTimeout(timer); timer = window.setTimeout(persist, 250) }
}
const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }
export const useStore = () => useSyncExternalStore(subscribe, get)
export const reset = () => set(seed())

/* ---------- Avisos ---------- */
export interface Toast { id: number; text: string; undo?: () => void }
let toasts: Toast[] = []
const tsubs = new Set<() => void>()
const emit = () => tsubs.forEach((f) => f())
export const useToasts = () => useSyncExternalStore((f) => { tsubs.add(f); return () => { tsubs.delete(f) } }, () => toasts)
export const dismiss = (id: number) => { toasts = toasts.filter((t) => t.id !== id); emit() }
let tid = 0
export function toast(text: string, before?: State) {
  const after = state
  const id = ++tid
  // Só desfaz se nada mais mudou desde então.
  const undo = before && (() => { if (state === after) { set(before); toast('Ação desfeita') } else toast('Não dá mais para desfazer: houve outra mudança') })
  toasts = [...toasts.slice(-2), { id, text, undo }]; emit()
  setTimeout(() => dismiss(id), 5000)
}

/* ---------- Utilidades ---------- */
const uid = (p: string) => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`
const logged = (s: State, ref: string, text: string): State => ({ ...s, log: [...s.log, { id: uid('g'), at: new Date().toISOString(), who: 'Marco', ref, text }] })
const patch = <T extends { id: string }>(l: T[], id: string, p: Partial<T>) => l.map((x) => (x.id === id ? { ...x, ...p } : x))
const code = (prefix: string, ids: string[]) => {
  const max = Math.max(0, ...ids.map((i) => Number(i.split('-').pop())))
  return `${prefix}-${String(max + 1).padStart(4, '0')}`
}
const yy = () => today().slice(2, 4)
export const byId = <T extends { id: string }>(l: T[], id?: string) => l.find((x) => x.id === id)
export const partyName = (s: State, id: string) => byId(s.clients, id)?.name ?? byId(s.suppliers, id)?.name ?? '—'

/* ---------- Cadastros ---------- */
export function saveClient(c: Omit<Client, 'id'>, id?: string): string {
  const nid = id ?? uid('c')
  const clients = id ? patch(state.clients, id, c) : [...state.clients, { ...c, id: nid }]
  set(logged({ ...state, clients }, nid, id ? 'Cadastro atualizado' : 'Cadastro criado'))
  toast(id ? 'Cliente atualizado' : 'Cliente cadastrado')
  return nid
}
export function saveSupplier(c: Omit<Supplier, 'id'>, id?: string) {
  set({ ...state, suppliers: id ? patch(state.suppliers, id, c) : [...state.suppliers, { ...c, id: uid('s') }] })
  toast(id ? 'Fornecedor atualizado' : 'Fornecedor cadastrado')
}

/* ---------- CRM ---------- */
export function saveDeal(d: Pick<Deal, 'title' | 'clientId' | 'value' | 'expected' | 'owner'>, id?: string) {
  const nid = id ?? uid('d')
  const deals = id ? patch(state.deals, id, d) : [...state.deals, { ...d, id: nid, stage: 'novo' as Stage, movedAt: today() }]
  set(logged({ ...state, deals }, nid, id ? 'Oportunidade editada' : 'Oportunidade criada'))
  toast(id ? 'Oportunidade atualizada' : 'Oportunidade criada')
}
const stageLabel = (s: Stage) => STAGES.find((x) => x.key === s)!.label
export function moveDeal(id: string, stage: Stage, lost?: { reason: string; note: string }) {
  const before = state
  const d = byId(state.deals, id)!
  if (d.stage === stage) return
  const s = {
    ...state,
    deals: patch(state.deals, id, { stage, movedAt: today(), lostReason: lost?.reason, lostNote: lost?.note }),
    clients: stage === 'ganho' ? patch(state.clients, d.clientId, { status: 'cliente' }) : state.clients,
    quotes: lost ? state.quotes.map((q) => (q.dealId === id && q.status === 'enviada' ? { ...q, status: 'recusada' as const, refusedReason: lost.reason } : q)) : state.quotes,
  }
  set(logged(s, id, `Movida para ${stageLabel(stage)}${lost ? `: ${lost.reason}` : ''}`))
  toast(`Movida para ${stageLabel(stage)}`, before)
}
export function saveActivity(a: Omit<Activity, 'id'>, id?: string) {
  set({ ...state, activities: id ? patch(state.activities, id, a) : [...state.activities, { ...a, id: uid('a') }] })
  toast(id ? 'Atividade atualizada' : 'Atividade criada')
}
export function toggleActivity(id: string) {
  const before = state
  const a = byId(state.activities, id)!
  const s = { ...state, activities: patch(state.activities, id, { doneAt: a.doneAt ? undefined : today() }) }
  set(logged(s, a.dealId ?? a.clientId, `${a.doneAt ? 'Reaberta' : 'Concluída'}: ${a.title}`))
  toast(a.doneAt ? 'Atividade reaberta' : 'Atividade concluída', before)
}

/* ---------- Cotações ---------- */
export function newQuote(from?: { clientId?: string; dealId?: string }): string {
  const id = code(`COT-${yy()}`, state.quotes.map((q) => q.id))
  const c = byId(state.clients, from?.clientId)
  const q: Quote = {
    id, clientId: from?.clientId ?? '', dealId: from?.dealId, status: 'rascunho', modal: 'FCL', incoterm: 'FOB', origin: '', destination: '', currency: 'USD', markup: 22,
    cargo: { commodity: '', packages: 0, kg: 0, cbm: 0, units: 1, unitType: "40' HC" }, charges: suggestCharges('FCL'),
    createdAt: today(), validUntil: addDays(today(), 15), transit: 18, freeDays: 14, terms: c?.terms ?? 30, notes: '',
  }
  set(logged({ ...state, quotes: [...state.quotes, q] }, id, 'Rascunho criado'))
  return id
}
export const isBlankQuote = (q: Quote) => q.status === 'rascunho' && !q.clientId && !q.origin && !q.destination && !q.cargo.kg && !q.cargo.commodity
export const dropQuote = (id: string) => set({ ...state, quotes: state.quotes.filter((q) => q.id !== id), log: state.log.filter((l) => l.ref !== id) })
/** Só rascunho pode ser alterado. */
export function editQuote(id: string, p: Partial<Quote>) {
  if (byId(state.quotes, id)?.status !== 'rascunho') return
  set({ ...state, quotes: patch(state.quotes, id, p) })
}
export function duplicateQuote(id: string): string {
  const o = byId(state.quotes, id)!
  const nid = code(`COT-${yy()}`, state.quotes.map((q) => q.id))
  const q: Quote = { ...o, id: nid, status: 'rascunho', dealId: undefined, processId: undefined, refusedReason: undefined, createdAt: today(), validUntil: addDays(today(), 15), charges: o.charges.map((c) => ({ ...c, id: chargeId() })) }
  set(logged({ ...state, quotes: [...state.quotes, q] }, nid, `Duplicada da ${id}`))
  toast(`${nid} criada a partir da ${id}`)
  return nid
}
/** Enviar coloca (ou cria) a oportunidade no funil com o valor da cotação. */
export function sendQuote(id: string) {
  const q = byId(state.quotes, id)!
  if (q.status !== 'rascunho') return
  const value = Math.round(priceQuote(q, state.fx).sale * state.fx[q.currency])
  let deals = state.deals
  let dealId = q.dealId
  const cur = byId(deals, dealId)
  if (cur && isOpenDeal(cur)) deals = patch(deals, cur.id, { value, ...(cur.stage === 'novo' || cur.stage === 'qualificacao' ? { stage: 'cotacao' as Stage, movedAt: today() } : {}) })
  else {
    dealId = uid('d')
    const city = (s: string) => s.split(',')[0]
    deals = [...deals, { id: dealId, title: `${city(q.origin)} x ${city(q.destination)}`, clientId: q.clientId, value, stage: 'cotacao', expected: q.validUntil, owner: byId(state.clients, q.clientId)!.owner, movedAt: today() }]
  }
  set(logged({ ...state, deals, quotes: patch(state.quotes, id, { status: 'enviada', dealId }) }, id, 'Marcada como enviada ao cliente'))
  toast('Cotação enviada. O funil do CRM foi atualizado')
}
export function reopenQuote(id: string) {
  const q = byId(state.quotes, id)!
  if (q.status !== 'enviada' && q.status !== 'recusada') return
  set(logged({ ...state, quotes: patch(state.quotes, id, { status: 'rascunho', refusedReason: undefined, validUntil: q.validUntil < today() ? addDays(today(), 15) : q.validUntil }) }, id, 'Reaberta para edição'))
  toast('Cotação reaberta como rascunho')
}
export function refuseQuote(id: string, reason: string, note: string) {
  const q = byId(state.quotes, id)!
  if (q.status !== 'enviada') return
  const d = byId(state.deals, q.dealId)
  const deals = d && isOpenDeal(d) ? patch(state.deals, d.id, { stage: 'perdido' as Stage, movedAt: today(), lostReason: reason, lostNote: note }) : state.deals
  set(logged({ ...state, deals, quotes: patch(state.quotes, id, { status: 'recusada', refusedReason: reason }) }, id, `Recusada: ${reason}`))
  toast('Cotação recusada e oportunidade movida para Perdido')
}
export function approveQuote(id: string): string {
  const q = byId(state.quotes, id)!
  if (q.status !== 'enviada' || q.validUntil < today()) return ''
  const client = byId(state.clients, q.clientId)!
  const processId = code(`PR-${yy()}`, state.processes.map((p) => p.id))
  const ids = state.entries.map((e) => e.id)
  const nextId = (k: 'AR' | 'AP') => { const n = code(k, ids.filter((i) => i.startsWith(k))); ids.push(n); return n }
  const r = buildFromQuote(q, { processId, nextId, fx: state.fx, now: today(), client, suppliers: state.suppliers, owner: client.owner })
  let s: State = {
    ...state, quotes: patch(state.quotes, id, { status: 'aprovada', processId }), processes: [...state.processes, r.process], entries: [...state.entries, ...r.entries],
    clients: patch(state.clients, client.id, { status: 'cliente' }),
    deals: q.dealId ? patch(state.deals, q.dealId, { stage: 'ganho', movedAt: today() }) : state.deals,
  }
  s = logged(s, id, `Aprovada pelo cliente. Gerou o processo ${processId}`)
  s = logged(s, processId, `Processo aberto a partir da ${id}, com ${r.entries.length} contas no Financeiro`)
  set(s)
  toast(`Processo ${processId} aberto com ${r.entries.length} contas no Financeiro`)
  return processId
}

/* ---------- Processos ---------- */
const syncFree = (p: Process): Process => (p.arrivedAt ? { ...p, containers: p.containers.map((c) => ({ ...c, freeUntil: addDays(p.arrivedAt, p.freeDays) })) } : p)
export function editProcess(id: string, p: Partial<Process>, note?: string) {
  const processes = state.processes.map((x) => { if (x.id !== id) return x; const n = { ...x, ...p }; return 'arrivedAt' in p || 'freeDays' in p ? syncFree(n) : n })
  const s = { ...state, processes }
  set(note ? logged(s, id, note) : s)
}
export function toggleDoc(id: string, key: string, label: string) {
  const p = byId(state.processes, id)!
  const has = p.docs.some((d) => d.key === key && d.receivedAt)
  editProcess(id, { docs: has ? p.docs.filter((d) => d.key !== key) : [...p.docs.filter((d) => d.key !== key), { key, receivedAt: today() }] }, `${label}: ${has ? 'voltou a pendente' : 'recebido'}`)
  toast(has ? `${label} voltou a pendente` : `${label} recebido`)
}
export function moveProcess(id: string, status: ProcessStatus) {
  const before = state
  const label = PROCESS_STATUS.find((x) => x.key === status)!.label
  editProcess(id, { status }, `Status: ${label}`)
  toast(`${id} agora está em ${label}`, before)
}

/* ---------- Financeiro ---------- */
export function saveEntry(e: Pick<Entry, 'kind' | 'desc' | 'partyId' | 'category' | 'doc' | 'currency' | 'amount' | 'due' | 'processId'>, id?: string) {
  if (id) {
    // Mudar valor, moeda ou favorecido de uma conta aprovada pede nova aprovação.
    const o = byId(state.entries, id)!
    const changed = o.kind === 'pagar' && o.approved && (o.amount !== e.amount || o.currency !== e.currency || o.partyId !== e.partyId)
    set(logged({ ...state, entries: patch(state.entries, id, { ...e, approved: changed ? false : o.approved }) }, id, changed ? 'Conta editada; voltou para aprovação' : 'Conta editada'))
    return toast(changed ? 'Conta atualizada. Precisa de nova aprovação' : 'Conta atualizada')
  }
  const k = e.kind === 'pagar' ? 'AP' : 'AR'
  const nid = code(k, state.entries.filter((x) => x.id.startsWith(k)).map((x) => x.id))
  set(logged({ ...state, entries: [...state.entries, { ...e, id: nid, issue: today(), approved: e.kind === 'receber', payments: [] }] }, nid, 'Conta criada'))
  toast(e.kind === 'pagar' ? `${nid} criada, aguardando aprovação` : `${nid} criada`)
}
export function approveEntry(id: string) {
  const before = state
  set(logged({ ...state, entries: patch(state.entries, id, { approved: true }) }, id, 'Pagamento aprovado'))
  toast(`${id} aprovada para pagamento`, before)
}
export function settle(id: string, p: Omit<Payment, 'id'>) {
  const e = byId(state.entries, id)!
  const verb = e.kind === 'pagar' ? 'Pagamento' : 'Recebimento'
  set(logged({ ...state, entries: patch(state.entries, id, { payments: [...e.payments, { ...p, amount: round2(p.amount), id: uid('b') }] }) }, id, `${verb} de ${money(p.amount, e.currency)} em ${p.account}`))
  toast(`${verb} de ${money(p.amount, e.currency)} registrado`)
}
export function reversePayment(id: string, paymentId: string, reason: string) {
  const e = byId(state.entries, id)!
  const p = byId(e.payments, paymentId)!
  set(logged({ ...state, entries: patch(state.entries, id, { payments: patch(e.payments, paymentId, { reversed: true }) }) }, id, `Baixa de ${money(p.amount, e.currency)} estornada: ${reason}`))
  toast('Baixa estornada. O saldo voltou a ficar em aberto')
}
export function cancelEntry(id: string, reason: string) {
  set(logged({ ...state, entries: patch(state.entries, id, { canceled: reason }) }, id, `Conta cancelada: ${reason}`))
  toast(`${id} cancelada`)
}
export const masterLabel = (p: Process) => MODALS[p.modal].master
