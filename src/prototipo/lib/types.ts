export type Currency = 'USD' | 'BRL' | 'EUR'
export type Modal = 'FCL' | 'LCL' | 'AEREO' | 'RODO'
export type Stage = 'novo' | 'qualificacao' | 'cotacao' | 'negociacao' | 'ganho' | 'perdido'
export type ActivityType = 'ligacao' | 'whatsapp' | 'reuniao' | 'visita' | 'email' | 'tarefa'
export type QuoteStatus = 'rascunho' | 'enviada' | 'aprovada' | 'recusada'
export type ProcessStatus = 'abertura' | 'booking' | 'embarcado' | 'destino' | 'entregue' | 'encerrado'
export type Basis = 'embarque' | 'container' | 'kgtax' | 'wm' | 'veiculo'
export type ChargeGroup = 'frete' | 'origem' | 'destino' | 'outros'
export type EntryKind = 'pagar' | 'receber'
/** Datas sem hora, sempre no formato AAAA-MM-DD e no fuso local. */
export type Day = string

export interface Client {
  id: string; name: string; country: string; city: string; contact: string; email: string; phone: string
  taxId: string; owner: string; status: 'lead' | 'cliente'; terms: number
}
export interface Supplier { id: string; name: string; kind: string; country: string; email: string; terms: number }
export interface Deal {
  id: string; title: string; clientId: string; value: number; stage: Stage; expected: Day; owner: string
  movedAt: Day; lostReason?: string; lostNote?: string
}
export interface Activity {
  id: string; type: ActivityType; title: string; clientId: string; dealId?: string; due: Day; time?: string
  owner: string; doneAt?: Day
}
export interface Charge {
  id: string; desc: string; group: ChargeGroup; supplierId: string; basis: Basis; currency: Currency; cost: number
  /** Total de venda da linha digitado à mão, na moeda da cotação. Vazio = usa o markup padrão. */
  fixedSale?: number
}
export interface Cargo { commodity: string; packages: number; kg: number; cbm: number; units: number; unitType: string }
export interface Quote {
  id: string; clientId: string; dealId?: string; status: QuoteStatus; modal: Modal; incoterm: string
  origin: string; destination: string; cargo: Cargo; charges: Charge[]; currency: Currency; markup: number
  createdAt: Day; validUntil: Day; transit: number; freeDays: number; terms: number; notes: string
  processId?: string; refusedReason?: string
}
export interface Container { number: string; type: string; freeUntil?: Day; returned?: boolean }
export interface Doc { key: string; receivedAt?: Day }
export interface Process {
  id: string; quoteId: string; clientId: string; modal: Modal; incoterm: string; origin: string; destination: string
  cargo: Cargo; status: ProcessStatus; owner: string; openedAt: Day; carrier: string; vessel: string; booking: string
  master: string; house: string; etd: Day; eta: Day; arrivedAt: Day; freeDays: number
  containers: Container[]; docs: Doc[]
}
export interface Payment { id: string; date: Day; amount: number; account: string; fx: number; reversed?: boolean }
export interface Entry {
  id: string; kind: EntryKind; desc: string; partyId: string; processId?: string; category: string; doc: string
  currency: Currency; amount: number; issue: Day; due: Day; approved: boolean; canceled?: string; payments: Payment[]
}
export interface Log { id: string; at: string; who: string; ref: string; text: string }
export interface State {
  clients: Client[]; suppliers: Supplier[]; deals: Deal[]; activities: Activity[]; quotes: Quote[]
  processes: Process[]; entries: Entry[]; log: Log[]; fx: Record<Currency, number>; seq: number
}
