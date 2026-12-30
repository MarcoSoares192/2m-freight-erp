import { useState } from 'react'
import { Copy, Pencil, Undo2 } from 'lucide-react'
import type { Entry, EntryKind } from '../lib/types'
import { diffDays, fmtDay, inQuick, money, plain, relDay, today, type Quick } from '../lib/format'
import { balance, canSettle, entryView, movements, type EntryView } from '../lib/rules'
import { approveEntry, partyName, useStore } from '../lib/store'
import { go, openDialog } from '../lib/nav'
import { Badge, byCurrency, Empty, ENTRY_VIEW, Filters, PageHead, Pick, Stat, Stats, Tabs } from '../ui'

export default function Finance({ tab }: { tab: EntryKind }) {
  const s = useStore()
  const [quick, setQuick] = useState<Quick>('todos'), [q, setQ] = useState(''), [st, setSt] = useState('abertas'), [who, setWho] = useState('')
  const now = today(), mine = s.entries.filter((e) => e.kind === tab), pay = tab === 'pagar'
  const total = (f: (e: Entry) => boolean) => { const l = mine.filter((e) => balance(e) > 0 && f(e)); return { ...byCurrency(l.map((e) => ({ currency: e.currency, value: balance(e) })), s.fx), n: l.length } }
  const open = total(() => true), late = total((e) => e.due < now), soon = total((e) => { const d = diffDays(e.due, now); return d >= 0 && d <= 7 })
  const done = movements(mine).filter((m) => m.date.slice(0, 7) === now.slice(0, 7))
  const doneUsd = done.reduce((t, m) => t + m.usd, 0), doneCur = byCurrency(done.map((m) => ({ currency: m.entry.currency, value: m.amount })), s.fx)
  const rows = mine.filter((e) => (!who || e.partyId === who) && (st === '' || (st === 'abertas' ? balance(e) > 0 : entryView(e) === st)) && inQuick(e.due, quick, balance(e) > 0) && plain(`${e.id} ${e.desc} ${e.doc} ${e.processId ?? ''} ${partyName(s, e.partyId)}`).includes(plain(q))).sort((a, b) => a.due.localeCompare(b.due))
  const foot = byCurrency(rows.filter((e) => !e.canceled).map((e) => ({ currency: e.currency, value: e.amount })), s.fx), footBal = byCurrency(rows.map((e) => ({ currency: e.currency, value: balance(e) })), s.fx)
  const sub = (x: { detail: string; n: number }) => <>{x.n} conta{x.n === 1 ? '' : 's'}{x.detail && <span className="block">{x.detail}</span>}</>
  return (
    <>
      <PageHead title="Financeiro" sub={`Câmbio de exemplo: 1 BRL = ${money(s.fx.BRL, 'USD', 4)} · 1 EUR = ${money(s.fx.EUR, 'USD', 4)}`} />
      <Tabs value={tab} onChange={(k) => { setSt('abertas'); setQuick('todos'); setWho(''); go(`financeiro-${k}`) }} tabs={[{ key: 'pagar', label: 'A Pagar', count: s.entries.filter((e) => e.kind === 'pagar' && balance(e) > 0).length }, { key: 'receber', label: 'A Receber', count: s.entries.filter((e) => e.kind === 'receber' && balance(e) > 0).length }]} />
      <Stats>
        <Stat label="Em aberto" value={open.usd} sub={sub(open)} onClick={() => { setSt('abertas'); setQuick('todos') }} /><Stat label="Vencido" value={late.usd} sub={sub(late)} tone={late.n ? 'bad' : undefined} onClick={() => { setSt('abertas'); setQuick('atrasados') }} />
        <Stat label="Vence em 7 dias" value={soon.usd} tone="warn" sub={sub(soon)} /><Stat label={pay ? 'Pago no mês' : 'Recebido no mês'} tone="ok" value={money(doneUsd)} sub={sub({ detail: doneCur.detail, n: new Set(done.map((d) => d.entry.id)).size })} onClick={() => { setSt('quitada'); setQuick('todos') }} />
      </Stats>
      <Filters quick={quick} onQuick={setQuick} search={q} onSearch={setQ} placeholder="Buscar conta, nome ou processo"><Pick label="Situação" value={st} onChange={setSt} all="Todas as situações" options={[['abertas', 'Só em aberto'], ...(Object.keys(ENTRY_VIEW) as EntryView[]).map((k) => [k, ENTRY_VIEW[k][1]] as [string, string])]} /><Pick label={pay ? 'Fornecedor' : 'Cliente'} value={who} onChange={setWho} all={pay ? 'Todos os fornecedores' : 'Todos os clientes'} options={[...new Set(mine.map((e) => e.partyId))].map((i) => [i, partyName(s, i)] as [string, string]).sort((a, b) => a[1].localeCompare(b[1]))} /></Filters>
      <div className="card overflow-hidden"><div className="overflow-x-auto">
        {rows.length ? <table className="tbl"><thead><tr><th>Vencimento</th><th>Conta</th><th>{pay ? 'Fornecedor' : 'Cliente'}</th><th>Categoria</th><th>Situação</th><th className="num">Valor</th><th className="num">Saldo</th><th className="fix" /></tr></thead>
          <tbody>{rows.map((e) => { const v = entryView(e), last = e.payments.filter((x) => !x.reversed).pop(); return (
            <tr key={e.id} data-entry={e.id}><td className="whitespace-nowrap">{fmtDay(e.due)}{balance(e) > 0 && <span className="block text-[13px] text-marinho-suave">{relDay(e.due)}</span>}</td>
              <td className="min-w-[190px]"><button className="link text-left" onClick={() => openDialog({ t: 'entryView', id: e.id })}>{e.id}</button>{e.processId && <a href={`#${e.processId}`} className="ml-2 text-[13px] text-marinho-suave hover:underline">{e.processId}</a>}<span className="block text-[13px] text-marinho-suave">{e.desc}</span></td>
              <td className="min-w-[130px]">{partyName(s, e.partyId)}</td><td className="min-w-[120px] text-marinho-suave">{e.category}</td><td><Badge tone={ENTRY_VIEW[v][0]}>{ENTRY_VIEW[v][1]}</Badge>{v === 'vencida' && !e.approved && <span className="mt-1 block"><Badge tone="warn">Sem aprovação</Badge></span>}</td><td className="num whitespace-nowrap">{money(e.amount, e.currency)}</td><td className="num whitespace-nowrap">{money(balance(e), e.currency)}</td>
              <td className="fix"><span className="flex items-center justify-end gap-0.5">
                {canSettle(e) && <button className="btn btn-main btn-sm" onClick={() => openDialog({ t: 'settle', id: e.id })}>{pay ? 'Pagar' : 'Receber'}</button>}
                {!e.approved && !e.canceled && <button className="btn btn-line btn-sm" onClick={() => approveEntry(e.id)}>Aprovar</button>}
                {last && <button className="icon-btn" title="Estornar última baixa" aria-label={`Estornar baixa de ${e.id}`} onClick={() => openDialog({ t: 'reverse', id: e.id, paymentId: last.id })}><Undo2 size={16} /></button>}
                {balance(e) > 0 && <button className="icon-btn" title="Editar" aria-label={`Editar ${e.id}`} onClick={() => openDialog({ t: 'entry', id: e.id })}><Pencil size={16} /></button>}
                <button className="icon-btn" title="Duplicar" aria-label={`Duplicar ${e.id}`} onClick={() => openDialog({ t: 'entry', from: e.id })}><Copy size={16} /></button></span></td></tr>) })}</tbody>
          <tfoot><tr><td colSpan={5}>{rows.length} conta{rows.length === 1 ? '' : 's'}{foot.mixed && <span className="block text-[13px] font-normal text-marinho-suave">Por moeda: {foot.detail}. Totais em USD pelo câmbio de exemplo.</span>}</td><td className="num whitespace-nowrap">{foot.usd}</td><td className="num whitespace-nowrap">{footBal.usd}</td><td className="fix !bg-slate-50" /></tr></tfoot></table>
          : <Empty title="Nenhuma conta neste filtro" text={pay ? 'Contas de fornecedores nascem da cotação aprovada. Despesas do escritório entram por “Nova conta”.' : 'Faturas nascem da cotação aprovada. Outras receitas entram por “Nova conta”.'}><button className="btn btn-line" onClick={() => { setSt(''); setWho(''); setQuick('todos'); setQ('') }}>Limpar filtros</button><button className="btn btn-main" onClick={() => openDialog({ t: 'entry', kind: tab })}>Nova conta</button></Empty>}
      </div></div>
    </>
  )
}
