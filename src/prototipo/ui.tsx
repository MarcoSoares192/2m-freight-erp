import { useEffect, useId, useState, type ReactNode } from 'react'
import * as D from '@radix-ui/react-dialog'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import { money, parseNumber, type Quick } from './lib/format'
import type { Currency } from './lib/types'
import { totals, type EntryView, type Fx, type QuoteView } from './lib/rules'

export const cx = (...a: (string | false | undefined)[]) => a.filter(Boolean).join(' ')

export type Tone = 'ok' | 'warn' | 'bad' | 'info' | 'mute'
const TONE: Record<Tone, string> = {
  ok: 'bg-emerald-50 text-emerald-800', warn: 'bg-amber-100 text-amber-900', bad: 'bg-red-50 text-red-700', info: 'bg-blue-50 text-blue-800', mute: 'bg-slate-100 text-slate-600',
}
export const Badge = ({ tone, wrap, children }: { tone: Tone; wrap?: boolean; children: ReactNode }) => (
  <span className={cx('inline-flex items-center rounded-md px-2 py-0.5 text-left text-[13px] leading-snug font-medium', !wrap && 'whitespace-nowrap', TONE[tone])}>{children}</span>
)
export const ENTRY_VIEW: Record<EntryView, [Tone, string]> = {
  cancelada: ['mute', 'Cancelada'], quitada: ['ok', 'Quitada'], aguardando: ['warn', 'Aguardando aprovação'], vencida: ['bad', 'Vencida'],
  parcial: ['info', 'Baixa parcial'], proxima: ['warn', 'Vence em 7 dias'], aberta: ['mute', 'A vencer'],
}
export const QUOTE_VIEW: Record<QuoteView, [Tone, string]> = {
  rascunho: ['mute', 'Rascunho'], enviada: ['warn', 'Enviada'], aprovada: ['ok', 'Aprovada'], recusada: ['bad', 'Recusada'], vencida: ['bad', 'Vencida'],
}

export function Modal({ title, sub, onClose, children, foot, wide }: { title: string; sub?: ReactNode; onClose: () => void; children: ReactNode; foot?: ReactNode; wide?: boolean }) {
  return (
    <D.Root open onOpenChange={(o) => !o && onClose()}>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-40 bg-marinho/40" />
        <D.Content aria-describedby={undefined}
          className={cx('fixed inset-x-0 bottom-0 z-50 flex max-h-[92%] flex-col rounded-t-2xl bg-white shadow-xl sm:inset-x-auto sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:max-h-[88%] sm:w-[calc(100%-32px)] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl', wide ? 'sm:max-w-3xl' : 'sm:max-w-lg')}>
          <div className="flex items-start gap-3 px-5 pb-3 pt-4">
            <div className="flex-1"><D.Title className="text-lg font-semibold text-marinho">{title}</D.Title>{sub && <div className="mt-0.5 text-marinho-suave">{sub}</div>}</div>
            <D.Close className="icon-btn -mr-2" aria-label="Fechar"><X size={18} /></D.Close>
          </div>
          <div className="flex-1 overflow-y-auto px-5 pb-5">{children}</div>
          {foot && <div className="flex flex-wrap justify-end gap-2 border-t border-slate-200 px-5 py-3">{foot}</div>}
        </D.Content>
      </D.Portal>
    </D.Root>
  )
}

export function Field({ label, error, hint, children, className }: { label: string; error?: string; hint?: string; children: ReactNode; className?: string }) {
  return (
    <label className={cx('block', className)}>
      <span className="label">{label}</span>
      {children}
      {error ? <span role="alert" className="mt-1 block text-[13px] text-red-700">{error}</span> : hint ? <span className="mt-1 block text-[13px] text-marinho-suave">{hint}</span> : null}
    </label>
  )
}

/** Campo numérico no formato brasileiro. Repassa o valor a cada tecla e formata ao sair. */
export function NumInput({ value, onChange, digits = 2, blank, suffix, ...rest }: { value: number | undefined; onChange: (v: number | undefined) => void; digits?: number; blank?: string; suffix?: string; disabled?: boolean; className?: string; 'aria-label'?: string; id?: string }) {
  const show = (v: number | undefined) => (v === undefined || (v === 0 && blank !== undefined) ? '' : v.toLocaleString('pt-BR', { minimumFractionDigits: digits === 2 ? 2 : 0, maximumFractionDigits: digits }))
  const [text, setText] = useState(show(value))
  const [on, setOn] = useState(false)
  useEffect(() => { if (!on) setText(show(value)) }, [value, on]) // eslint-disable-line
  return (
    <span className="relative block">
      <input {...rest} inputMode="decimal" className={cx('field num', suffix && 'pr-9', rest.className)} placeholder={blank} value={text}
        onFocus={(e) => { setOn(true); e.target.select() }} onBlur={() => setOn(false)}
        onChange={(e) => { setText(e.target.value); onChange(e.target.value.trim() ? parseNumber(e.target.value) : undefined) }} />
      {suffix && <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[13px] text-marinho-suave">{suffix}</span>}
    </span>
  )
}

export function PageHead({ title, sub, children }: { title: ReactNode; sub?: ReactNode; children?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-3">
      <div className="flex-1 basis-60"><h1 className="text-2xl font-semibold tracking-tight text-marinho">{title}</h1>{sub && <div className="mt-0.5 text-marinho-suave">{sub}</div>}</div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </div>
  )
}
export function Tabs({ tabs, value, onChange }: { tabs: { key: string; label: string; count?: number }[]; value: string; onChange: (k: string) => void }) {
  return (
    <div className="mb-4 flex gap-1 overflow-x-auto border-b border-slate-200" role="tablist">
      {tabs.map((t) => (
        <button key={t.key} role="tab" aria-selected={value === t.key} onClick={() => onChange(t.key)}
          className={cx('-mb-px flex min-h-[42px] shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 px-3 font-medium focus-visible:ring-inset', value === t.key ? 'border-ouro text-marinho' : 'border-transparent text-marinho-suave hover:text-marinho')}>
          {t.label}{!!t.count && <span className="rounded-md bg-slate-100 px-1.5 text-[13px]">{t.count}</span>}
        </button>
      ))}
    </div>
  )
}
export const QUICKS: { key: Quick; label: string }[] = [
  { key: 'todos', label: 'Todos' }, { key: 'hoje', label: 'Hoje' }, { key: 'semana', label: 'Esta semana' }, { key: 'atrasados', label: 'Atrasados' }, { key: 'mes', label: 'Mês atual' },
]
export function Filters({ quick, onQuick, search, onSearch, placeholder, children }: { quick?: Quick; onQuick?: (q: Quick) => void; search: string; onSearch: (s: string) => void; placeholder: string; children?: ReactNode }) {
  return (
    <div className="mb-3 space-y-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <input type="search" value={search} onChange={(e) => onSearch(e.target.value)} placeholder={placeholder} aria-label={placeholder} className="field flex-1 basis-52 sm:max-w-sm" />
        {children}
      </div>
      {onQuick && (
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filtro rápido">
          {QUICKS.map((x) => (
            <button key={x.key} aria-pressed={quick === x.key} onClick={() => onQuick(x.key)}
              className={cx('min-h-[34px] whitespace-nowrap rounded-full border px-3 text-[13px] font-medium', quick === x.key ? 'border-marinho bg-marinho text-white' : 'border-slate-300 bg-white text-marinho-suave hover:border-slate-400')}>{x.label}</button>
          ))}
        </div>
      )}
    </div>
  )
}
export const Pick = ({ value, onChange, label, all, options }: { value: string; onChange: (v: string) => void; label: string; all: string; options: [string, string][] }) => (
  <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className="field !w-auto max-w-full">
    <option value="">{all}</option>{options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
  </select>
)
export const Stat = ({ label, value, sub, tone, onClick }: { label: string; value: ReactNode; sub?: ReactNode; tone?: 'bad' | 'warn' | 'ok'; onClick?: () => void }) => {
  const C = onClick ? 'button' : 'div'
  return (
    <C onClick={onClick} className={cx('card flex flex-col items-start px-4 py-3 text-left last:odd:col-span-2 lg:last:odd:col-span-1', !!onClick && 'hover:border-slate-400')}>
      <div className="text-[13px] text-marinho-suave">{label}</div>
      <div className={cx('mt-1 text-xl font-semibold tabular-nums tracking-tight', tone === 'bad' ? 'text-red-700' : tone === 'warn' ? 'text-amber-700' : tone === 'ok' ? 'text-emerald-700' : 'text-marinho')}>{value}</div>
      {sub && <div className="mt-0.5 text-[13px] text-marinho-suave">{sub}</div>}
    </C>
  )
}
export const Stats = ({ children }: { children: ReactNode }) => <div className="mb-4 grid grid-cols-2 gap-3 lg:auto-cols-fr lg:grid-flow-col lg:grid-cols-none">{children}</div>
export const Empty = ({ title, text, children }: { title: string; text: string; children?: ReactNode }) => (
  <div className="px-6 py-10 text-center"><p className="font-semibold text-marinho">{title}</p><p className="mx-auto mt-1 max-w-md text-marinho-suave">{text}</p>{children && <div className="mt-4 flex justify-center gap-2">{children}</div>}</div>
)

/** Total por moeda, com o equivalente em USD quando há moeda diferente de USD. */
export function byCurrency(items: { currency: Currency; value: number }[], fx: Fx, digits = 2) {
  const t = totals(items, fx)
  const mixed = t.list.some((i) => i.currency !== 'USD')
  return { usd: money(t.usd, 'USD', digits), detail: mixed ? t.list.map((i) => money(i.value, i.currency, digits)).join(' + ') : '', mixed }
}

export interface Column<T> { key: string; label: string; sub?: ReactNode; foot?: ReactNode; items: T[] }
/** Quadro arrastável com setas como alternativa ao arrasto. */
export function Board<T extends { id: string }>({ columns, card, owner, onMove }: { columns: Column<T>[]; card: (i: T) => ReactNode; owner: (i: T) => string; onMove: (id: string, to: string) => void }) {
  const [drag, setDrag] = useState<string | null>(null)
  const [over, setOver] = useState<string | null>(null)
  const hid = useId()
  return (
    <div className="-mx-4 snap-x snap-proximity scroll-px-4 overflow-x-auto px-4 pb-3 md:-mx-6 md:px-6">
      <div className="flex min-w-max gap-3 xl:min-w-0">
        {columns.map((c, ci) => (
          <section key={c.key} aria-labelledby={hid + c.key} data-column={c.key}
            onDragOver={(e) => { e.preventDefault(); setOver(c.key) }} onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(null) }}
            onDrop={(e) => { e.preventDefault(); if (drag) onMove(drag, c.key); setDrag(null); setOver(null) }}
            className={cx('w-[264px] shrink-0 snap-start rounded-xl p-2 xl:w-auto xl:flex-1 xl:shrink', over === c.key ? 'bg-ouro-claro ring-2 ring-ouro' : 'bg-slate-200/50')}>
            <header className="px-1.5 pb-2 pt-1">
              <h2 id={hid + c.key} className="flex items-center gap-2 font-semibold text-marinho"><span className="flex-1">{c.label}</span><span className="text-[13px] font-medium text-marinho-suave">{c.items.length}</span></h2>
              {c.sub && <div className="text-[13px] tabular-nums text-marinho-suave">{c.sub}</div>}
            </header>
            <div className="min-h-[72px] space-y-2">
              {c.items.map((i) => (
                <article key={i.id} draggable data-card={i.id} onDragStart={(e) => { e.dataTransfer.setData('text/plain', i.id); setDrag(i.id) }} onDragEnd={() => { setDrag(null); setOver(null) }}
                  className={cx('cursor-grab rounded-lg border border-slate-200 bg-white p-2.5 active:cursor-grabbing', drag === i.id && 'opacity-40')}>
                  {card(i)}
                  <div className="-mb-1 mt-1.5 flex items-center"><span className="mr-auto"><Avatar name={owner(i)} /></span>
                    <button className="icon-btn" disabled={ci === 0} aria-label={`Mover para ${columns[ci - 1]?.label ?? ''}`} onClick={() => onMove(i.id, columns[ci - 1].key)}><ChevronLeft size={18} /></button>
                    <button className="icon-btn" disabled={ci === columns.length - 1} aria-label={`Mover para ${columns[ci + 1]?.label ?? ''}`} onClick={() => onMove(i.id, columns[ci + 1].key)}><ChevronRight size={18} /></button>
                  </div>
                </article>
              ))}
              {!c.items.length && <p className="px-2 py-5 text-center text-[13px] text-marinho-suave">Arraste um cartão para cá</p>}
            </div>
            {c.foot}
          </section>
        ))}
      </div>
    </div>
  )
}
export const LogList = ({ items }: { items: { id: string; at: string; who: string; text: string; ref?: string }[] }) => (
  <ol className="divide-y divide-slate-100">
    {items.map((l) => (
      <li key={l.id} className="py-2.5"><div>{l.ref && <span className="font-medium">{l.ref} · </span>}{l.text}</div><div className="text-[13px] text-marinho-suave">{l.who}, {new Date(l.at).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</div></li>
    ))}
    {!items.length && <li className="py-4 text-marinho-suave">Nada registrado ainda.</li>}
  </ol>
)

export const Avatar = ({ name }: { name: string }) => <span title={name} className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-marinho text-[13px] font-semibold text-white">{name[0]}</span>
