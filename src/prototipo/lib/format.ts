import type { Currency, Day } from './types'

const pad = (n: number) => String(n).padStart(2, '0')
export const toDay = (d: Date): Day => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const parseDay = (d: Day) => { const [y, m, x] = d.split('-').map(Number); return new Date(y, m - 1, x) }
export const today = () => toDay(new Date())
export const addDays = (d: Day, n: number): Day => { const x = parseDay(d); x.setDate(x.getDate() + n); return toDay(x) }
export const diffDays = (a: Day, b: Day) => Math.round((parseDay(a).getTime() - parseDay(b).getTime()) / 864e5)

export const fmtDay = (d?: Day) => (d ? d.split('-').reverse().join('/') : '—')
export const fmtShort = (d?: Day) => (d ? d.split('-').reverse().slice(0, 2).join('/') : '—')
export const relDay = (d: Day) => {
  const n = diffDays(d, today())
  if (n === 0) return 'hoje'
  if (n === 1) return 'amanhã'
  if (n === -1) return 'ontem'
  return n > 0 ? `em ${n} dias` : `há ${-n} dias`
}
export const fmtStamp = (iso: string) => new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })

export const money = (v: number, c: Currency = 'USD', digits = 2, locale = 'pt-BR') =>
  new Intl.NumberFormat(locale, { style: 'currency', currency: c, minimumFractionDigits: digits, maximumFractionDigits: digits })
    .format(Math.abs(v) < 0.005 ? 0 : v)
export const money0 = (v: number, c: Currency = 'USD') => money(v, c, 0)
export const num = (v: number, digits = 0) => v.toLocaleString('pt-BR', { maximumFractionDigits: digits })
export const pct = (v: number) => `${v.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`
export const round2 = (v: number) => Math.round((v + Number.EPSILON) * 100) / 100

/** Aceita "1.234,56", "1234,56", "1234.56" e "1.500" (milhar). */
export function parseNumber(text: string): number {
  let s = text.trim().replace(/[^\d.,-]/g, '')
  if (!s) return 0
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.')
  else if (/^-?[1-9]\d{0,2}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '')
  const n = Number(s)
  return Number.isFinite(n) ? n : 0
}

export const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

export type Quick = 'todos' | 'hoje' | 'semana' | 'atrasados' | 'mes'
/** Semana de segunda a domingo. */
export function weekRange(d: Day): [Day, Day] {
  const start = addDays(d, -((parseDay(d).getDay() + 6) % 7))
  return [start, addDays(start, 6)]
}
export function inQuick(d: Day, q: Quick, open = true, now = today()): boolean {
  if (q === 'todos') return true
  if (!d) return false
  if (q === 'hoje') return d === now
  if (q === 'atrasados') return open && d < now
  if (q === 'mes') return d.slice(0, 7) === now.slice(0, 7)
  const [a, b] = weekRange(now)
  return d >= a && d <= b
}
