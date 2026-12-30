import type { Activity, Basis, Cargo, Charge, Client, Currency, Day, Deal, Entry, Modal, Process, ProcessStatus, Quote, Stage, State, Supplier } from './types'
import { addDays, diffDays, round2, today } from './format'

/* ---------- Tabelas ---------- */
export const STAGES: { key: Stage; label: string; prob: number }[] = [
  { key: 'novo', label: 'Novo lead', prob: 10 },
  { key: 'qualificacao', label: 'Qualificação', prob: 30 },
  { key: 'cotacao', label: 'Cotação enviada', prob: 50 },
  { key: 'negociacao', label: 'Negociação', prob: 75 },
  { key: 'ganho', label: 'Ganho', prob: 100 },
  { key: 'perdido', label: 'Perdido', prob: 0 },
]
export const PROCESS_STATUS: { key: ProcessStatus; label: string }[] = [
  { key: 'abertura', label: 'Abertura' },
  { key: 'booking', label: 'Booking confirmado' },
  { key: 'embarcado', label: 'Em trânsito' },
  { key: 'destino', label: 'No destino' },
  { key: 'entregue', label: 'Entregue' },
  { key: 'encerrado', label: 'Encerrado' },
]
export const MODALS: Record<Modal, { label: string; master: string; house: string; vessel: string; unit: string }> = {
  FCL: { label: 'Marítimo FCL', master: 'MBL', house: 'HBL', vessel: 'Navio / viagem', unit: 'Containers' },
  LCL: { label: 'Marítimo LCL', master: 'MBL', house: 'HBL', vessel: 'Navio / viagem', unit: 'Volumes' },
  AEREO: { label: 'Aéreo', master: 'MAWB', house: 'HAWB', vessel: 'Voo', unit: 'Volumes' },
  RODO: { label: 'Rodoviário', master: 'CRT', house: 'MIC/DTA', vessel: 'Placa', unit: 'Veículos' },
}
export const BASIS: Record<Basis, string> = {
  embarque: 'por embarque', container: 'por container', kgtax: 'por kg taxável', wm: 'por W/M', veiculo: 'por veículo',
}
export const BASIS_FOR: Record<Modal, Basis[]> = {
  FCL: ['container', 'embarque'], LCL: ['wm', 'embarque'], AEREO: ['kgtax', 'embarque'], RODO: ['veiculo', 'embarque'],
}
export const GROUPS = { frete: 'Frete', origem: 'Origem', destino: 'Destino', outros: 'Outros' } as const
export const INCOTERMS = ['EXW', 'FCA', 'FAS', 'FOB', 'CFR', 'CIF', 'CPT', 'CIP', 'DAP', 'DPU', 'DDP']
export const LOST_REASONS = ['Preço', 'Prazo / transit time', 'Fechou com concorrente', 'Projeto cancelado', 'Sem retorno', 'Outro']
export const OWNERS = ['Marco', 'Ana (exemplo)', 'Bruno (exemplo)']
export const ACCOUNTS: { name: string; currency: Currency }[] = [
  { name: 'Conta operacional USD', currency: 'USD' }, { name: 'Conta BRL', currency: 'BRL' }, { name: 'Conta EUR', currency: 'EUR' },
]
export const CATEGORIES = {
  receber: ['Frete e serviços', 'Comissão de agente', 'Reembolso', 'Outras receitas'],
  pagar: ['Frete internacional', 'Taxas de origem', 'Taxas de destino', 'Serviços de terceiros', 'Salários', 'Aluguel e escritório', 'Sistemas', 'Impostos e taxas', 'Outras despesas'],
} as const
export const PLACES = [
  'Miami, US (USMIA)', 'Miami Airport, US (MIA)', 'Port Everglades, US (USPEF)', 'Jacksonville, US (USJAX)', 'Houston, US (USHOU)',
  'Santos, BR (BRSSZ)', 'Navegantes, BR (BRNVT)', 'Paranaguá, BR (BRPNG)', 'Guarulhos, BR (GRU)', 'Viracopos, BR (VCP)', 'São Paulo, BR',
  'Valparaíso, CL (CLVAP)', 'San Antonio, CL (CLSAI)', 'Santiago Airport, CL (SCL)', 'Buenos Aires, AR (ARBUE)', 'Ezeiza, AR (EZE)',
  'Assunção, PY (PYASU)', 'Montevidéu, UY (UYMVD)', 'Hamburgo, DE (DEHAM)', 'Xangai, CN (CNSHA)',
]
export const MIN_MARGIN = 10
export const STALE_DAYS = 14

/* ---------- Câmbio: fx[moeda] = quantos USD vale 1 unidade ---------- */
export type Fx = Record<Currency, number>
export const toUsd = (v: number, c: Currency, fx: Fx) => v * fx[c]

/* ---------- Cotação ---------- */
export const chargeableKg = (c: Cargo) => Math.max(c.kg, c.cbm * 167)
export const wm = (c: Cargo) => Math.max(c.kg / 1000, c.cbm, 1)
export function quantity(basis: Basis, c: Cargo) {
  if (basis === 'container' || basis === 'veiculo') return c.units
  if (basis === 'kgtax') return round2(chargeableKg(c))
  if (basis === 'wm') return round2(wm(c))
  return 1
}
export interface PricedCharge extends Charge { qty: number; costTotal: number; costInQuote: number; sale: number; marginPct: number }
/** Mesma conta da calculadora AXIA: venda = custo x (1 + markup). A margem exibida é lucro sobre a venda. */
export const applyMarkup = (cost: number, markup: number) => round2(cost * (1 + Math.max(markup, 0) / 100))
export function priceQuote(q: Pick<Quote, 'charges' | 'cargo' | 'currency' | 'markup'>, fx: Fx) {
  const lines: PricedCharge[] = q.charges.map((c) => {
    const qty = quantity(c.basis, q.cargo)
    const costTotal = round2(qty * c.cost)
    const costInQuote = round2(toUsd(costTotal, c.currency, fx) / fx[q.currency])
    const sale = c.fixedSale ?? applyMarkup(costInQuote, q.markup)
    return { ...c, qty, costTotal, costInQuote, sale, marginPct: sale ? ((sale - costInQuote) / sale) * 100 : 0 }
  })
  const cost = round2(lines.reduce((s, l) => s + l.costInQuote, 0))
  const sale = round2(lines.reduce((s, l) => s + l.sale, 0))
  const profit = round2(sale - cost)
  return { lines, cost, sale, profit, marginPct: sale ? (profit / sale) * 100 : 0 }
}
export function quoteMissing(q: Quote, fx: Fx): string[] {
  const m: string[] = []
  if (!q.clientId) m.push('Escolha o cliente')
  if (!q.origin) m.push('Informe a origem')
  if (!q.destination) m.push('Informe o destino')
  if (q.modal === 'AEREO' || q.modal === 'LCL') { if (!q.cargo.kg && !q.cargo.cbm) m.push('Informe peso ou cubagem') }
  else if (!q.cargo.units) m.push('Informe a quantidade de ' + MODALS[q.modal].unit.toLowerCase())
  const p = priceQuote(q, fx)
  if (!q.charges.length || !p.sale) m.push('Inclua ao menos um item com valor')
  if (p.lines.some((l) => l.cost > 0 && !l.supplierId)) m.push('Escolha o fornecedor de cada custo')
  if (!q.validUntil || q.validUntil < today()) m.push('A validade precisa ser hoje ou depois')
  return m
}
export type QuoteView = Quote['status'] | 'vencida'
export const quoteView = (q: Quote, now = today()): QuoteView => (q.status === 'enviada' && q.validUntil < now ? 'vencida' : q.status)

/* ---------- CRM ---------- */
export const nextActivity = (acts: Activity[], dealId: string) =>
  acts.filter((a) => a.dealId === dealId && !a.doneAt).sort((a, b) => (a.due + (a.time ?? '')).localeCompare(b.due + (b.time ?? '')))[0]
export const isOpenDeal = (d: Deal) => d.stage !== 'ganho' && d.stage !== 'perdido'
export function dealAlerts(d: Deal, acts: Activity[], now = today()) {
  if (!isOpenDeal(d)) return []
  const out: { tone: 'warn' | 'bad'; text: string }[] = []
  if (d.expected < now) out.push({ tone: 'bad', text: 'Previsão vencida' })
  if (!nextActivity(acts, d.id)) out.push({ tone: 'warn', text: 'Sem próxima ação' })
  const idle = diffDays(now, d.movedAt)
  if (idle >= STALE_DAYS) out.push({ tone: 'warn', text: `Parado há ${idle} dias` })
  return out
}
export function crmStats(deals: Deal[], now = today()) {
  const open = deals.filter(isOpenDeal)
  const won = deals.filter((d) => d.stage === 'ganho')
  const lost = deals.filter((d) => d.stage === 'perdido')
  const prob = (d: Deal) => STAGES.find((s) => s.key === d.stage)!.prob / 100
  const sum = (l: Deal[]) => l.reduce((s, d) => s + d.value, 0)
  return {
    total: sum(open), weighted: open.reduce((s, d) => s + d.value * prob(d), 0),
    conversion: won.length + lost.length ? (won.length / (won.length + lost.length)) * 100 : 0,
    ticket: won.length ? sum(won) / won.length : 0,
    wonMonth: sum(won.filter((d) => d.movedAt.slice(0, 7) === now.slice(0, 7))),
  }
}

/* ---------- Financeiro ---------- */
export const paid = (e: Entry) => round2(e.payments.filter((p) => !p.reversed).reduce((s, p) => s + p.amount, 0))
export const balance = (e: Entry) => (e.canceled ? 0 : Math.max(0, round2(e.amount - paid(e))))
export type EntryView = 'cancelada' | 'quitada' | 'aguardando' | 'vencida' | 'parcial' | 'proxima' | 'aberta'
export function entryView(e: Entry, now = today()): EntryView {
  if (e.canceled) return 'cancelada'
  if (balance(e) === 0) return 'quitada'
  if (e.due < now) return 'vencida'
  if (!e.approved) return 'aguardando'
  if (paid(e) > 0) return 'parcial'
  return diffDays(e.due, now) <= 7 ? 'proxima' : 'aberta'
}
export const canSettle = (e: Entry) => !e.canceled && balance(e) > 0 && (e.kind === 'receber' || e.approved)
export function settleError(e: Entry, amount: number): string | null {
  if (e.kind === 'pagar' && !e.approved) return 'Conta ainda não aprovada'
  if (!(amount > 0)) return 'Informe um valor maior que zero'
  if (round2(amount) > balance(e)) return 'O valor é maior que o saldo em aberto'
  return null
}
/** Totais separados por moeda e o equivalente em USD. Nunca soma moedas diferentes sem converter. */
export function totals(items: { currency: Currency; value: number }[], fx: Fx) {
  const by: Partial<Record<Currency, number>> = {}
  for (const i of items) if (i.value) by[i.currency] = round2((by[i.currency] ?? 0) + i.value)
  const list = (Object.keys(by) as Currency[]).map((c) => ({ currency: c, value: by[c]! }))
  return { list, usd: round2(list.reduce((s, i) => s + toUsd(i.value, i.currency, fx), 0)) }
}
/** Movimentos realizados, em USD pelo câmbio da própria baixa. */
export const movements = (entries: Entry[]) =>
  entries.flatMap((e) => e.payments.filter((p) => !p.reversed).map((p) => ({ entry: e, date: p.date, usd: p.amount * p.fx, amount: p.amount })))

/* ---------- Processos ---------- */
interface DocDef { key: string; label: string; stage: ProcessStatus; modals?: Modal[]; usExport?: boolean }
export const DOCS: DocDef[] = [
  { key: 'invoice', label: 'Commercial Invoice', stage: 'embarcado' },
  { key: 'packing', label: 'Packing List', stage: 'embarcado' },
  { key: 'aes', label: 'AES / ITN', stage: 'embarcado', usExport: true },
  { key: 'vgm', label: 'VGM', stage: 'embarcado', modals: ['FCL'] },
  { key: 'arrival', label: 'Arrival Notice', stage: 'destino' },
  { key: 'customs', label: 'Liberação aduaneira', stage: 'entregue' },
  { key: 'pod', label: 'Comprovante de entrega (POD)', stage: 'entregue' },
]
export const docsFor = (p: Pick<Process, 'modal' | 'origin'>) =>
  DOCS.filter((d) => (!d.modals || d.modals.includes(p.modal)) && (!d.usExport || p.origin.includes(', US')))
export const statusIndex = (s: ProcessStatus) => PROCESS_STATUS.findIndex((x) => x.key === s)
export const nextStatus = (s: ProcessStatus) => PROCESS_STATUS[statusIndex(s) + 1]?.key
export const pendingDocs = (p: Process) => docsFor(p).filter((d) => !p.docs.some((x) => x.key === d.key && x.receivedAt))
/** Documentos já devidos para a próxima etapa. */
export const dueDocs = (p: Process) => pendingDocs(p).filter((d) => statusIndex(d.stage) <= statusIndex(p.status) + 1)

export type Field = 'booking' | 'carrier' | 'vessel' | 'etd' | 'eta' | 'master' | 'arrivedAt'
export type Missing =
  | { kind: 'doc'; key: string; label: string }
  | { kind: 'field'; field: Field; label: string; date?: boolean }
  | { kind: 'containers'; label: string }
  | { kind: 'returns'; label: string }
  | { kind: 'finance'; label: string }
/** O que falta para o processo entrar em cada etapa até `to`. */
export function missingFor(p: Process, to: ProcessStatus, entries: Entry[]): Missing[] {
  const out: Missing[] = []
  const m = MODALS[p.modal]
  const need = (field: Field, label: string, date = false) => { if (!p[field]) out.push({ kind: 'field', field, label, date }) }
  for (let i = statusIndex(p.status) + 1; i <= statusIndex(to); i++) {
    const s = PROCESS_STATUS[i].key
    if (s === 'booking') { need('carrier', 'Transportador'); need('booking', 'Número do booking'); need('etd', 'ETD', true); need('eta', 'ETA', true) }
    if (s === 'embarcado') {
      need('master', `Número do ${m.master}`); need('vessel', m.vessel)
      if (p.modal === 'FCL' && p.containers.filter((c) => c.number).length < p.cargo.units) out.push({ kind: 'containers', label: 'Número de cada container' })
    }
    if (s === 'destino') need('arrivedAt', 'Data de chegada', true)
    if (s === 'encerrado') {
      if (p.containers.some((c) => !c.returned)) out.push({ kind: 'returns', label: 'Devolução dos containers vazios' })
      const open = entries.filter((e) => e.processId === p.id && balance(e) > 0)
      if (open.length) out.push({ kind: 'finance', label: `${open.length} conta(s) em aberto neste processo` })
    }
    for (const d of pendingDocs(p)) if (d.stage === s) out.push({ kind: 'doc', key: d.key, label: d.label })
  }
  return out
}
export function processAlerts(p: Process, now = today()) {
  const out: { tone: 'warn' | 'bad'; text: string }[] = []
  if (p.status === 'encerrado') return out
  const free = p.containers.filter((c) => c.freeUntil && !c.returned).map((c) => c.freeUntil!).sort()[0]
  if (free) {
    const n = diffDays(free, now)
    if (n < 0) out.push({ tone: 'bad', text: `Free time vencido há ${-n} dia${n === -1 ? '' : 's'}` })
    else if (n <= 5) out.push({ tone: 'warn', text: n === 0 ? 'Free time vence hoje' : `Free time: ${n} dia${n === 1 ? '' : 's'}` })
  }
  const i = statusIndex(p.status)
  if (i < 2 && p.etd && p.etd < now) out.push({ tone: 'bad', text: 'ETD vencido' })
  if (i === 2 && p.eta && p.eta < now) out.push({ tone: 'bad', text: 'ETA vencido' })
  if (i < 2 && p.etd && p.etd >= now && diffDays(p.etd, now) <= 3 && dueDocs(p).length) out.push({ tone: 'warn', text: 'Embarca em breve com pendência' })
  return out
}
/** Resultado: previsto vem da cotação, atual vem das contas do processo. */
export function processResult(p: Process, s: State) {
  const q = s.quotes.find((x) => x.id === p.quoteId)
  const pq = q && priceQuote(q, s.fx)
  const live = s.entries.filter((e) => e.processId === p.id && !e.canceled)
  // Parte já baixada usa o câmbio da baixa; o saldo usa o câmbio atual.
  const usd = (e: Entry) => e.payments.filter((x) => !x.reversed).reduce((t, x) => t + x.amount * x.fx, 0) + toUsd(balance(e), e.currency, s.fx)
  const sum = (k: Entry['kind']) => round2(live.filter((e) => e.kind === k).reduce((t, e) => t + usd(e), 0))
  const planned = { sale: pq ? round2(pq.sale * s.fx[q!.currency]) : 0, cost: pq ? round2(pq.cost * s.fx[q!.currency]) : 0 }
  const actual = { sale: sum('receber'), cost: sum('pagar') }
  return { planned, actual }
}

/** Aprovação da cotação: cria o processo, a fatura do cliente e as contas dos fornecedores. */
export function buildFromQuote(q: Quote, ctx: { processId: string; nextId: (k: 'AR' | 'AP') => string; fx: Fx; now: Day; client: Client; suppliers: Supplier[]; owner: string }) {
  const { now } = ctx
  const p = priceQuote(q, ctx.fx)
  const process: Process = {
    id: ctx.processId, quoteId: q.id, clientId: q.clientId, modal: q.modal, incoterm: q.incoterm, origin: q.origin, destination: q.destination,
    cargo: { ...q.cargo }, status: 'abertura', owner: ctx.owner, openedAt: now, carrier: '', vessel: '', booking: '', master: '', house: '',
    etd: '', eta: '', arrivedAt: '', freeDays: q.freeDays,
    containers: q.modal === 'FCL' ? Array.from({ length: q.cargo.units }, () => ({ number: '', type: q.cargo.unitType })) : [], docs: [],
  }
  const frete = p.lines.find((l) => l.group === 'frete' && l.supplierId)
  if (frete) process.carrier = ctx.suppliers.find((s) => s.id === frete.supplierId)?.name ?? ''
  const entries: Entry[] = [{
    id: ctx.nextId('AR'), kind: 'receber', desc: `Frete e serviços ${process.id}`, partyId: q.clientId, processId: process.id,
    category: 'Frete e serviços', doc: '', currency: q.currency, amount: p.sale, issue: now, due: addDays(now, q.terms), approved: true, payments: [],
  }]
  const groups = new Map<string, PricedCharge[]>()
  for (const l of p.lines) if (l.costTotal > 0) { const k = `${l.supplierId}|${l.currency}`; groups.set(k, [...(groups.get(k) ?? []), l]) }
  for (const ls of groups.values()) {
    const sup = ctx.suppliers.find((s) => s.id === ls[0].supplierId)
    entries.push({
      id: ctx.nextId('AP'), kind: 'pagar', desc: ls.map((l) => l.desc).join(', '), partyId: ls[0].supplierId, processId: process.id,
      category: { frete: 'Frete internacional', origem: 'Taxas de origem', destino: 'Taxas de destino', outros: 'Serviços de terceiros' }[ls[0].group],
      doc: '', currency: ls[0].currency, amount: round2(ls.reduce((s, l) => s + l.costTotal, 0)), issue: now, due: addDays(now, sup?.terms ?? 30), approved: false, payments: [],
    })
  }
  return { process, entries }
}
