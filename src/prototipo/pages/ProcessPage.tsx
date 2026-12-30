import { ArrowRight, Check, ChevronLeft, Circle, Plus } from 'lucide-react'
import type { Process } from '../lib/types'
import { addDays, diffDays, fmtDay, money, num, pct, relDay, today } from '../lib/format'
import { balance, canSettle, docsFor, entryView, missingFor, MODALS, nextStatus, processAlerts, processResult, PROCESS_STATUS, statusIndex } from '../lib/rules'
import { approveEntry, byId, editProcess, partyName, toast, toggleDoc, useStore } from '../lib/store'
import { go, openDialog } from '../lib/nav'
import { MissingItem, tryMove } from '../dialogs/ops'
import { Badge, cx, Empty, ENTRY_VIEW, Field, LogList, NumInput, PageHead, Tabs } from '../ui'

export default function ProcessPage({ id, tab }: { id: string; tab: string }) {
  const s = useStore()
  const p = byId(s.processes, id)
  if (!p) return <Empty title="Processo não encontrado" text="Confira o número ou use a busca no topo."><a className="btn btn-main" href="#processos">Ver processos</a></Empty>
  const next = nextStatus(p.status), at = statusIndex(p.status), alerts = processAlerts(p)
  const entries = s.entries.filter((e) => e.processId === id)
  return (
    <>
      <a href="#processos" className="link mb-2 inline-flex items-center gap-1 text-[13px]"><ChevronLeft size={15} />Processos</a>
      <PageHead title={<span className="flex flex-wrap items-center gap-2.5">{id}{alerts.map((a) => <Badge key={a.text} tone={a.tone}>{a.text}</Badge>)}</span>} sub={<><button className="link" onClick={() => openDialog({ t: 'sheet', id: p.clientId })}>{partyName(s, p.clientId)}</button> · {p.origin} → {p.destination}</>}>
        <a className="btn btn-line" href={`#${p.quoteId}`}>Ver {p.quoteId}</a>
        {next && <button className="btn btn-gold" onClick={() => tryMove(s, id, next)}>Avançar para {PROCESS_STATUS[at + 1].label}<ArrowRight size={16} /></button>}
      </PageHead>
      <ol className="card mb-4 flex overflow-x-auto px-2 py-3">{PROCESS_STATUS.map((x, i) => <li key={x.key} aria-current={i === at ? 'step' : undefined} className={cx('flex flex-1 basis-32 shrink-0 flex-col gap-1.5 px-2 text-[13px]', i === at ? 'font-semibold text-marinho' : 'text-marinho-suave')}><i className={cx('h-1.5 rounded', i < at ? 'bg-marinho' : i === at ? 'bg-ouro' : 'bg-slate-200')} />{x.label}</li>)}</ol>
      <Tabs value={tab} onChange={(k) => go(k === 'resumo' ? id : `${id}-${k}`)} tabs={[{ key: 'resumo', label: 'Resumo' }, { key: 'carga', label: 'Carga e documentos' }, { key: 'financeiro', label: 'Financeiro', count: entries.length }, { key: 'historico', label: 'Histórico' }]} />
      {tab === 'resumo' && <Overview p={p} />}
      {tab === 'carga' && <Cargo p={p} />}
      {tab === 'financeiro' && <Money p={p} />}
      {tab === 'historico' && <div className="card max-w-3xl px-4 py-2"><LogList items={s.log.filter((l) => l.ref === id).map(({ ref: _r, ...l }) => l).reverse()} /></div>}
    </>
  )
}

function Overview({ p }: { p: Process }) {
  const s = useStore()
  const m = MODALS[p.modal], next = nextStatus(p.status), miss = next ? missingFor(p, next, s.entries) : []
  const txt = (k: 'carrier' | 'vessel' | 'booking' | 'master' | 'house', label: string) => <Field label={label}><input key={p[k]} className="field" defaultValue={p[k]} onBlur={(e) => { const v = e.target.value.trim(); if (v !== p[k]) { editProcess(p.id, { [k]: v }, `${label}: ${v || 'removido'}`); toast(`${label} salvo`) } }} /></Field>
  const date = (k: 'etd' | 'eta' | 'arrivedAt', label: string) => <Field label={label}><input key={p[k]} type="date" max={k === 'arrivedAt' ? today() : undefined} className="field" defaultValue={p[k]} onBlur={(e) => { const v = e.target.value; if (v !== p[k]) { editProcess(p.id, { [k]: v }, `${label}: ${fmtDay(v)}`); toast(`${label} salvo`) } }} /></Field>
  return (
    <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
      <section className="card p-4 sm:p-5"><h2 className="h2">Embarque</h2><p className="mb-4 text-[13px] text-marinho-suave">Rota, carga e transportador vieram da cotação. Cada campo é salvo ao sair dele.</p>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">{txt('carrier', 'Transportador')}{txt('booking', 'Booking')}{txt('vessel', m.vessel)}{date('etd', 'ETD')}{date('eta', 'ETA')}{date('arrivedAt', 'Chegada real')}{txt('master', m.master)}{txt('house', m.house)}<div><span className="label">Responsável</span><p className="py-2 font-medium">{p.owner}</p></div></div>
      </section>
      <section className="card p-4 sm:p-5"><h2 className="h2">{next ? `Para avançar a ${PROCESS_STATUS[statusIndex(next)].label}` : 'Processo encerrado'}</h2>
        {miss.map((x) => <MissingItem key={x.label} p={p} m={x} />)}
        {!miss.length && <p className="mt-2 flex items-center gap-2 text-emerald-800"><Check size={18} />{next ? 'Sem pendências. Já pode avançar.' : 'Tudo entregue e quitado.'}</p>}
      </section>
    </div>
  )
}

function Cargo({ p }: { p: Process }) {
  const boxed = p.modal === 'FCL' || p.modal === 'RODO'
  const setBox = (i: number, x: Partial<Process['containers'][number]>, note: string) => editProcess(p.id, { containers: p.containers.map((c, j) => (j === i ? { ...c, ...x } : c)) }, note)
  return (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <section className="card p-4 sm:p-5"><h2 className="h2 mb-2">Documentos</h2>
        {docsFor(p).map((d) => { const r = p.docs.find((x) => x.key === d.key && x.receivedAt), due = statusIndex(d.stage) <= statusIndex(p.status) + 1; return (
          <div key={d.key} className="flex items-center gap-3 border-b border-slate-100 py-2.5 last:border-0">
            {r ? <Check size={18} className="shrink-0 text-emerald-700" /> : <Circle size={18} className={cx('shrink-0', due ? 'text-amber-600' : 'text-slate-300')} />}
            <span className="flex-1">{d.label}<span className="block text-[13px] text-marinho-suave">{r ? `Recebido em ${fmtDay(r.receivedAt)}` : `Necessário para ${PROCESS_STATUS[statusIndex(d.stage)].label}`}</span></span>
            <button className={cx('btn btn-sm', r ? 'btn-text' : 'btn-line')} onClick={() => toggleDoc(p.id, d.key, d.label)}>{r ? 'Desfazer' : 'Marcar como recebido'}</button>
          </div>) })}
        <p className="mt-3 text-[13px] text-marinho-suave">O envio de arquivos entra quando o sistema for ligado ao banco.</p>
      </section>
      <div className="grid gap-4">
        <section className="card p-4 sm:p-5"><h2 className="h2 mb-3">Carga</h2>
          <dl className="grid grid-cols-2 gap-3">{[['Mercadoria', p.cargo.commodity], ['Volumes', num(p.cargo.packages)], ['Peso bruto', `${num(p.cargo.kg, 1)} kg`], ['Cubagem', `${num(p.cargo.cbm, 2)} m³`], ['Incoterm', p.incoterm], ...(boxed ? [['Equipamento', `${p.cargo.units} x ${p.cargo.unitType}`]] : [])].map(([l, v]) => <div key={l}><dt className="text-[13px] text-marinho-suave">{l}</dt><dd className="font-medium">{v || '—'}</dd></div>)}</dl>
        </section>
        {p.modal === 'FCL' && <section className="card p-4 sm:p-5"><h2 className="h2">Containers e free time</h2>
          <div className="my-3 max-w-[200px]"><Field label="Free time contratado"><NumInput digits={0} suffix="dias" className="!pr-12" value={p.freeDays} onChange={(v) => editProcess(p.id, { freeDays: v ?? 0 })} /></Field></div>
          {p.containers.map((c, i) => { const left = c.freeUntil && !c.returned ? diffDays(c.freeUntil, today()) : null; return (
            <div key={i} className="border-t border-slate-100 py-3"><div className="flex flex-wrap items-center gap-2"><input key={c.number} aria-label={`Número do container ${i + 1}`} placeholder="TMFU 000000-0" className="field !w-44" defaultValue={c.number} onBlur={(e) => { const v = e.target.value.trim().toUpperCase(); if (v !== c.number) setBox(i, { number: v }, `Container ${v}`) }} /><span className="flex-1 text-marinho-suave">{c.type}</span>
              {c.returned ? <Badge tone="ok">Devolvido</Badge> : c.freeUntil && <button className="btn btn-line btn-sm" onClick={() => { setBox(i, { returned: true }, `Container ${c.number} devolvido`); toast('Devolução registrada') }}>Registrar devolução</button>}</div>
              {left !== null && <div className="mt-2"><div className="h-2 rounded bg-slate-100"><div className={cx('h-2 rounded', left < 0 ? 'bg-red-600' : left <= 5 ? 'bg-amber-500' : 'bg-emerald-600')} style={{ width: `${Math.min(100, Math.max(4, ((p.freeDays - left) / (p.freeDays || 1)) * 100))}%` }} /></div><p className="mt-1 text-[13px] text-marinho-suave">Limite {fmtDay(c.freeUntil)}, {relDay(c.freeUntil!)}</p></div>}
              {!c.freeUntil && <p className="mt-1 text-[13px] text-marinho-suave">O prazo começa na data de chegada{p.eta && `, previsto até ${fmtDay(addDays(p.eta, p.freeDays))}`}.</p>}
            </div>) })}
        </section>}
      </div>
    </div>
  )
}

function Money({ p }: { p: Process }) {
  const s = useStore()
  const r = processResult(p, s), rows = s.entries.filter((e) => e.processId === p.id)
  const col = (x: { sale: number; cost: number }) => [money(x.sale), money(x.cost), money(x.sale - x.cost), x.sale ? pct(((x.sale - x.cost) / x.sale) * 100) : '—']
  const a = col(r.planned), b = col(r.actual)
  return (
    <div className="grid gap-4">
      <section className="card p-4 sm:p-5"><h2 className="h2">Resultado do processo, em USD</h2><p className="text-[13px] text-marinho-suave">Previsto vem da cotação. Atual soma as contas lançadas aqui.</p>
        <div className="overflow-x-auto"><table className="tbl mt-2 max-w-2xl"><thead><tr><th className="!pl-0" /><th className="num">Previsto</th><th className="num">Atual</th></tr></thead><tbody>{['Venda', 'Custo', 'Resultado', 'Margem'].map((l, i) => <tr key={l} className={i > 1 ? 'font-semibold' : ''}><td className="!pl-0">{l}</td><td className="num">{a[i]}</td><td className={cx('num', i > 1 && r.actual.sale - r.actual.cost < 0 && 'text-red-700')}>{b[i]}</td></tr>)}</tbody></table></div>
      </section>
      <section className="card overflow-hidden"><div className="flex items-center px-4 pt-3"><h2 className="h2 flex-1">Contas</h2><button className="btn btn-line btn-sm" onClick={() => openDialog({ t: 'entry', processId: p.id })}><Plus size={15} />Adicionar conta</button></div>
        <div className="overflow-x-auto"><table className="tbl"><thead><tr><th>Conta</th><th>Descrição</th><th>Vencimento</th><th>Situação</th><th className="num">Valor</th><th className="num">Saldo</th><th className="fix" /></tr></thead><tbody>
          {rows.map((e) => <tr key={e.id}><td className="whitespace-nowrap"><button className="link" onClick={() => openDialog({ t: 'entryView', id: e.id })}>{e.id}</button><span className="block text-[13px] text-marinho-suave">{e.kind === 'pagar' ? 'A pagar' : 'A receber'}</span></td><td className="min-w-[180px]">{e.desc}<span className="block text-[13px] text-marinho-suave">{partyName(s, e.partyId)}</span></td><td>{fmtDay(e.due)}</td><td><Badge tone={ENTRY_VIEW[entryView(e)][0]}>{ENTRY_VIEW[entryView(e)][1]}</Badge></td><td className="num whitespace-nowrap">{money(e.amount, e.currency)}</td><td className="num whitespace-nowrap">{money(balance(e), e.currency)}</td>
            <td className="fix text-right">{canSettle(e) ? <button className="btn btn-line btn-sm" onClick={() => openDialog({ t: 'settle', id: e.id })}>{e.kind === 'pagar' ? 'Pagar' : 'Receber'}</button> : !e.approved && !e.canceled && <button className="btn btn-line btn-sm" onClick={() => approveEntry(e.id)}>Aprovar</button>}</td></tr>)}
        </tbody></table></div>
      </section>
    </div>
  )
}
