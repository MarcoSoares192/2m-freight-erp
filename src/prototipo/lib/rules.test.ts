import { describe, expect, it } from 'vitest'
import type { Entry, Quote } from './types'
import { addDays, inQuick, parseNumber, today, weekRange } from './format'
import { applyMarkup, balance, canSettle, chargeableKg, entryView, missingFor, priceQuote, processAlerts, processResult, settleError, totals } from './rules'
import { seed } from './seed'
import * as store from './store'

const fx = { USD: 1, BRL: 0.2, EUR: 1.1 }
const cargo = { commodity: '', packages: 1, kg: 100, cbm: 2, units: 2, unitType: '' }
const entry = (x: Partial<Entry> = {}): Entry => ({ id: 'AP-1', kind: 'pagar', desc: '', partyId: 's1', category: '', doc: '', currency: 'USD', amount: 100, issue: '2026-01-01', due: '2026-01-31', approved: true, payments: [], ...x })

describe('números e datas', () => {
  it.each([['1.234,56', 1234.56], ['1234.56', 1234.56], ['1.500', 1500], ['0.185', 0.185], ['2,85', 2.85], ['', 0]])('lê %s', (t, v) => expect(parseNumber(t)).toBe(v))
  it('semana vai de segunda a domingo', () => expect(weekRange('2026-12-30')).toEqual(['2026-12-28', '2027-01-03']))
  it('atrasado só vale para o que está aberto', () => { expect(inQuick('2026-01-01', 'atrasados', true, '2026-01-02')).toBe(true); expect(inQuick('2026-01-01', 'atrasados', false, '2026-01-02')).toBe(false) })
})
describe('cotação', () => {
  it('markup é sobre o custo', () => expect(applyMarkup(80, 25)).toBe(100))
  it('peso taxável aéreo usa o maior', () => expect(chargeableKg(cargo)).toBe(334))
  it('converte custo em outra moeda e respeita venda fixa', () => {
    const base = { group: 'frete' as const, supplierId: 's1', desc: '' }
    const p = priceQuote({ cargo, currency: 'USD', markup: 25, charges: [{ ...base, id: '1', basis: 'container', currency: 'BRL', cost: 200 }, { ...base, id: '2', basis: 'embarque', currency: 'USD', cost: 0, fixedSale: 50 }] }, fx)
    expect(p.cost).toBe(80); expect(p.sale).toBe(150); expect(p.profit).toBe(70)
  })
})
describe('financeiro', () => {
  it('baixa parcial, estorno e saldo', () => {
    const e = entry({ payments: [{ id: 'a', date: '', amount: 40, account: '', fx: 1 }, { id: 'b', date: '', amount: 60, account: '', fx: 1, reversed: true }] })
    expect(balance(e)).toBe(60); expect(entryView(e, '2026-01-01')).toBe('parcial'); expect(settleError(e, 61)).toBeTruthy(); expect(settleError(e, 60)).toBeNull()
  })
  it('não paga conta sem aprovação', () => { const e = entry({ approved: false }); expect(canSettle(e)).toBe(false); expect(settleError(e, 10)).toBeTruthy() })
  it('nunca soma moedas sem converter', () => expect(totals([{ currency: 'USD', value: 10 }, { currency: 'BRL', value: 100 }, { currency: 'BRL', value: 50 }], fx)).toEqual({ list: [{ currency: 'USD', value: 10 }, { currency: 'BRL', value: 150 }], usd: 40 }))
})
describe('fluxo integrado', () => {
  it('enviar, aprovar e gerar processo e contas sem redigitar', () => {
    store.reset()
    const id = store.newQuote({ clientId: 'c8' })
    store.editQuote(id, { origin: 'Miami, US (USMIA)', destination: 'Santos, BR (BRSSZ)' })
    store.sendQuote(id)
    let q = store.byId(store.get().quotes, id) as Quote
    expect(store.byId(store.get().deals, q.dealId)?.stage).toBe('cotacao')
    store.editQuote(id, { markup: 1 }); expect(store.byId(store.get().quotes, id)!.markup).toBe(22)
    const pid = store.approveQuote(id)
    const s = store.get(), p = store.byId(s.processes, pid)!
    q = store.byId(s.quotes, id)!
    expect(p.origin).toBe(q.origin); expect(p.carrier).toBe('Atlantic Blue Line')
    expect(store.byId(s.clients, 'c8')!.status).toBe('cliente'); expect(store.byId(s.deals, q.dealId)!.stage).toBe('ganho')
    const es = s.entries.filter((e) => e.processId === pid)
    expect(es.map((e) => e.kind)).toEqual(['receber', 'pagar', 'pagar'])
    expect(es.filter((e) => e.kind === 'pagar').every((e) => !e.approved)).toBe(true)
    const r = processResult(p, s); expect(r.actual).toEqual(r.planned)
    expect(store.approveQuote(id)).toBe('')
    expect(new Set(s.entries.map((e) => e.id)).size).toBe(s.entries.length)
  })
  it('etapa bloqueia com pendência e acumula as intermediárias', () => {
    const s = seed(), p = s.processes.find((x) => x.status === 'abertura')!
    expect(missingFor(p, 'booking', s.entries).map((m) => m.label)).toEqual(['Número do booking', 'ETD', 'ETA'])
    expect(missingFor(p, 'embarcado', s.entries).length).toBeGreaterThan(6)
    expect(missingFor(p, 'abertura', s.entries)).toEqual([])
  })
  it('chegada define o free time e o alerta', () => {
    store.reset()
    const p = store.get().processes.find((x) => x.status === 'booking')!
    store.editProcess(p.id, { arrivedAt: addDays(today(), -12) })
    const n = store.byId(store.get().processes, p.id)!
    expect(n.containers[0].freeUntil).toBe(addDays(today(), 2)); expect(processAlerts(n).some((a) => a.text === 'Free time: 2 dias')).toBe(true)
  })
  it('editar valor de conta aprovada exige nova aprovação', () => {
    store.reset()
    const e = store.get().entries.find((x) => x.kind === 'pagar' && x.approved && !x.payments.length)!
    store.saveEntry({ ...e, amount: e.amount + 1 }, e.id)
    expect(store.byId(store.get().entries, e.id)!.approved).toBe(false)
  })
})
