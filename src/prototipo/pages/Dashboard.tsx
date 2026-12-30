import { useState } from 'react'
import type { Entry } from '../lib/types'
import { addDays, diffDays, fmtShort, inQuick, money, money0, parseDay, relDay, today, toDay } from '../lib/format'
import { balance, canSettle, entryView, isOpenDeal, movements, processAlerts, PROCESS_STATUS, toUsd } from '../lib/rules'
import { approveEntry, partyName, useStore } from '../lib/store'
import { go, openDialog } from '../lib/nav'
import { Badge, byCurrency, cx, Empty, ENTRY_VIEW, PageHead, Stat, Stats } from '../ui'

const IN = '#1f5fa8', OUT = '#cf9322'
interface Bucket { label: string; full: string; in: number; out: number }

function Flow({ entries }: { entries: Entry[] }) {
  const [mode, setMode] = useState<'6m' | '30d'>('6m')
  const [at, setAt] = useState<number | null>(null)
  const now = today(), mov = movements(entries)
  const sum = (kind: Entry['kind'], f: (d: string) => boolean) => mov.filter((m) => m.entry.kind === kind && f(m.date)).reduce((s, m) => s + m.usd, 0)
  const data: Bucket[] = mode === '6m'
    ? Array.from({ length: 6 }, (_, i) => {
      const n = parseDay(now), d = new Date(n.getFullYear(), n.getMonth() - 5 + i, 1), k = toDay(d).slice(0, 7), f = (x: string) => x.slice(0, 7) === k
      return { label: d.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', ''), full: d.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }), in: sum('receber', f), out: sum('pagar', f) }
    })
    : Array.from({ length: 6 }, (_, i) => {
      const a = addDays(now, -29 + i * 5), b = addDays(a, 4), f = (x: string) => x >= a && x <= b
      return { label: fmtShort(a), full: `${fmtShort(a)} a ${fmtShort(b)}`, in: sum('receber', f), out: sum('pagar', f) }
    })
  const top = Math.max(1000, ...data.flatMap((d) => [d.in, d.out]))
  const step = [500, 1000, 2000, 5000, 10000, 20000, 50000].find((s) => top / s <= 5) ?? 100000
  const max = Math.ceil(top / step) * step
  const ticks = Array.from({ length: max / step + 1 }, (_, i) => i * step)
  return (
    <section className="card p-4">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="h2 flex-1">Entradas e saídas, em USD</h2>
        <div className="flex gap-1 rounded-lg bg-slate-200/60 p-1">{([['6m', '6 meses'], ['30d', '30 dias']] as const).map(([k, l]) => <button key={k} aria-pressed={mode === k} onClick={() => { setMode(k); setAt(null) }} className={cx('min-h-[30px] rounded-md px-2.5 text-[13px] font-medium', mode === k ? 'bg-white text-marinho shadow-sm' : 'text-marinho-suave')}>{l}</button>)}</div>
      </div>
      <div className="mt-2 flex gap-4 text-[13px] text-marinho-suave">{[[IN, 'Entradas'], [OUT, 'Saídas']].map(([c, l]) => <span key={l} className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-sm" style={{ background: c }} />{l}</span>)}</div>
      <div className="mt-4 flex h-52">
        <div className="relative w-10 shrink-0 text-right text-[13px] tabular-nums text-marinho-suave">{ticks.map((t) => <span key={t} className="absolute right-2 translate-y-1/2" style={{ bottom: `${(t / max) * 100}%` }}>{t / 1000}k</span>)}</div>
        <div className="relative flex flex-1">
          {ticks.map((t) => <i key={t} className={cx('absolute inset-x-0 border-t', t ? 'border-slate-100' : 'border-slate-300')} style={{ bottom: `${(t / max) * 100}%` }} />)}
          {data.map((d, i) => (
            <button key={d.label} aria-label={`${d.full}: entradas ${money0(d.in)}, saídas ${money0(d.out)}`} onMouseEnter={() => setAt(i)} onMouseLeave={() => setAt(null)} onFocus={() => setAt(i)} onBlur={() => setAt(null)}
              className={cx('relative flex flex-1 items-end justify-center gap-[2px] rounded-t', at === i && 'bg-slate-100/70')}>
              {([[d.in, IN], [d.out, OUT]] as const).map(([v, c]) => <i key={c} className="w-[30%] max-w-[22px] rounded-t" style={{ height: `${(v / max) * 100}%`, background: c }} />)}
              {at === i && <span className={cx('pointer-events-none absolute top-0 z-10 w-44 rounded-lg bg-marinho px-3 py-2 text-left text-[13px] text-white shadow-lg', i > 2 ? 'right-1/2' : 'left-1/2')}><b className="font-semibold">{d.full}</b><br />Entradas {money0(d.in)}<br />Saídas {money0(d.out)}<br />Resultado {money0(d.in - d.out)}</span>}
            </button>
          ))}
        </div>
      </div>
      <div className="ml-10 mt-2 flex text-[13px] text-marinho-suave">{data.map((d) => <span key={d.label} className="flex-1 text-center">{d.label}</span>)}</div>
      <details className="mt-3 text-[13px]"><summary className="cursor-pointer text-marinho-suave">Ver em tabela</summary>
        <table className="tbl mt-2 !text-[13px]"><thead><tr><th>Período</th><th className="num">Entradas</th><th className="num">Saídas</th></tr></thead><tbody>{data.map((d) => <tr key={d.label}><td>{d.full}</td><td className="num">{money0(d.in)}</td><td className="num">{money0(d.out)}</td></tr>)}</tbody></table>
      </details>
    </section>
  )
}

function Categories({ entries }: { entries: Entry[] }) {
  const month = today().slice(0, 7)
  const mov = movements(entries).filter((m) => m.date.slice(0, 7) === month)
  const block = (kind: Entry['kind'], title: string, color: string) => {
    const by = new Map<string, number>()
    for (const m of mov) if (m.entry.kind === kind) by.set(m.entry.category, (by.get(m.entry.category) ?? 0) + m.usd)
    const rows = [...by].sort((a, b) => b[1] - a[1]), top = rows[0]?.[1] ?? 1
    return (
      <div><h3 className="text-[13px] font-medium text-marinho-suave">{title}</h3>
        {rows.map(([c, v]) => <div key={c} className="mt-2"><div className="flex justify-between gap-3"><span>{c}</span><span className="tabular-nums">{money0(v)} <span className="text-[13px] text-marinho-suave">{Math.round((v / rows.reduce((t, r) => t + r[1], 0)) * 100)}%</span></span></div><div className="mt-1 h-2 rounded bg-slate-100"><div className="h-2 rounded" style={{ width: `${(v / top) * 100}%`, background: color }} /></div></div>)}
        {!rows.length && <p className="mt-2 text-marinho-suave">Nada realizado neste mês.</p>}
      </div>
    )
  }
  return <section className="card p-4"><h2 className="h2 mb-3">Categorias no mês, em USD</h2><div className="grid gap-6 sm:grid-cols-2">{block('receber', 'Receitas', IN)}{block('pagar', 'Despesas', OUT)}</div></section>
}

export default function Dashboard() {
  const s = useStore()
  const now = today()
  const open = s.entries.filter((e) => balance(e) > 0)
  const due = open.filter((e) => diffDays(e.due, now) <= 15).sort((a, b) => a.due.localeCompare(b.due)).slice(0, 8)
  const list = (k: Entry['kind'], f: (e: Entry) => boolean = () => true) => byCurrency(open.filter((e) => e.kind === k && f(e)).map((e) => ({ currency: e.currency, value: balance(e) })), s.fx, 0)
  const month = movements(s.entries).filter((m) => m.date.slice(0, 7) === now.slice(0, 7))
  const net = month.reduce((t, m) => t + (m.entry.kind === 'receber' ? m.usd : -m.usd), 0)
  const live = s.processes.filter((p) => p.status !== 'encerrado')
  const week = live.flatMap((p) => ([['Saída', p.etd, 'booking'], ['Chegada', p.eta, 'embarcado']] as const).filter(([, d]) => d && inQuick(d, 'semana')).map(([l, d]) => ({ p, l, d }))).sort((a, b) => a.d.localeCompare(b.d))
  const alerts = live.map((p) => ({ p, a: processAlerts(p) })).filter((x) => x.a.length).sort((a, b) => Number(b.a.some((x) => x.tone === 'bad')) - Number(a.a.some((x) => x.tone === 'bad')))
  const fin = (k: Entry['kind']) => {
    const val = (f: (n: number) => boolean) => open.filter((e) => e.kind === k && f(diffDays(e.due, now))).reduce((t, e) => t + toUsd(balance(e), e.currency, s.fx), 0)
    return [['Vencido', val((n) => n < 0), 'bg-red-600'], ['Vence em 7 dias', val((n) => n >= 0 && n <= 7), 'bg-amber-500'], ['Mais adiante', val((n) => n > 7), 'bg-emerald-600']] as const
  }
  return (
    <>
      <PageHead title="Dashboard" sub={new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })} />
      <Stats>
        <Stat label="A receber" value={list('receber').usd} sub={list('receber').mixed ? 'equivalente em USD' : undefined} onClick={() => go('financeiro-receber')} />
        <Stat label="A pagar" value={list('pagar').usd} sub={list('pagar').mixed ? 'equivalente em USD' : undefined} onClick={() => go('financeiro-pagar')} />
        <Stat label="Resultado de caixa no mês" value={money0(net)} tone={net < 0 ? 'bad' : undefined} />
        <Stat label="Processos ativos" value={live.length} sub={`${alerts.length} com alerta`} onClick={() => go('processos')} />
        <Stat label="Funil aberto" value={money0(s.deals.filter(isOpenDeal).reduce((t, d) => t + d.value, 0))} onClick={() => go('crm')} />
      </Stats>
      <div className="grid items-start gap-4 xl:grid-cols-3">
        <div className="grid gap-4 xl:col-span-2">
          <Flow entries={s.entries} />
          <section className="card">
            <div className="flex items-baseline gap-3 px-4 pt-4"><h2 className="h2 flex-1">Próximos vencimentos <span className="text-[13px] font-normal text-marinho-suave">vencidos e próximos 15 dias</span></h2><a className="link" href="#financeiro">Ver todos</a></div>
            <div className="overflow-x-auto"><table className="tbl"><thead><tr><th>Vencimento</th><th>Conta</th><th>Situação</th><th className="num">Saldo</th><th className="fix" /></tr></thead><tbody>
              {due.map((e) => <tr key={e.id}><td className="whitespace-nowrap">{fmtShort(e.due)}<span className="block text-[13px] text-marinho-suave">{relDay(e.due)}</span></td>
                <td><button className="link text-left" onClick={() => openDialog({ t: 'entryView', id: e.id })}>{partyName(s, e.partyId)}</button><span className="block text-[13px] text-marinho-suave">{e.id} · {e.kind === 'pagar' ? 'a pagar' : 'a receber'}</span></td>
                <td><Badge tone={ENTRY_VIEW[entryView(e)][0]}>{ENTRY_VIEW[entryView(e)][1]}</Badge></td><td className="num whitespace-nowrap">{money(balance(e), e.currency)}</td>
                <td className="fix text-right">{canSettle(e) ? <button className="btn btn-line btn-sm" onClick={() => openDialog({ t: 'settle', id: e.id })}>{e.kind === 'pagar' ? 'Pagar' : 'Receber'}</button> : <button className="btn btn-line btn-sm" onClick={() => approveEntry(e.id)}>Aprovar</button>}</td></tr>)}
            </tbody></table></div>
            {!due.length && <Empty title="Nada vencendo" text="Nenhuma conta vencida ou a vencer nos próximos 15 dias." />}
          </section>
          <Categories entries={s.entries} />
        </div>
        <div className="grid gap-4">
          <section className="card p-4"><h2 className="h2 mb-2">Processos com alerta</h2>
            {alerts.map(({ p, a }) => <a key={p.id} href={`#${p.id}`} className="block border-b border-slate-100 py-2.5 last:border-0 hover:bg-slate-50"><span className="font-medium">{p.id} · {partyName(s, p.clientId)}</span><span className="mt-1 flex flex-wrap gap-1.5">{a.map((x) => <Badge key={x.text} tone={x.tone}>{x.text}</Badge>)}</span></a>)}
            {!alerts.length && <p className="text-marinho-suave">Nenhum alerta. Tudo dentro do prazo.</p>}
          </section>
          <section className="card p-4"><h2 className="h2 mb-2">Embarques da semana</h2>
            {week.map(({ p, l, d }) => <a key={p.id + l} href={`#${p.id}`} className="flex gap-3 border-b border-slate-100 py-2.5 last:border-0 hover:bg-slate-50"><span className="w-16 shrink-0"><b className="block font-semibold tabular-nums">{fmtShort(d)}</b><span className="text-[13px] text-marinho-suave">{l}</span></span><span className="flex-1"><span className="block font-medium">{partyName(s, p.clientId)}</span><span className="block text-[13px] text-marinho-suave">{p.origin.split(',')[0]} → {p.destination.split(',')[0]} · {PROCESS_STATUS.find((x) => x.key === p.status)!.label}</span></span></a>)}
            {!week.length && <p className="text-marinho-suave">Nenhuma saída ou chegada nesta semana.</p>}
          </section>
          <section className="card p-4"><h2 className="h2">Situação financeira, em USD</h2>
            {(['receber', 'pagar'] as const).map((k) => { const f = fin(k), tot = f.reduce((t, x) => t + x[1], 0) || 1; return (
              <div key={k} className="mt-3"><h3 className="text-[13px] font-medium text-marinho-suave">{k === 'receber' ? 'A receber' : 'A pagar'}</h3>
                <div className="mt-1.5 flex h-3 gap-[2px] overflow-hidden rounded">{f.filter((x) => x[1]).map(([l, v, c]) => <i key={l} className={c} style={{ width: `${(v / tot) * 100}%` }} />)}</div>
                {f.map(([l, v, c]) => <div key={l} className="mt-1.5 flex items-center gap-2"><i className={cx('h-2.5 w-2.5 rounded-sm', c)} /><span className="flex-1">{l}</span><span className="tabular-nums">{money0(v)}</span></div>)}</div>) })}
          </section>
        </div>
      </div>
    </>
  )
}
