import { useEffect, useState } from 'react'
import { Check, ChevronLeft, Copy, MessageSquareText, Pencil, Plus, RotateCcw, Send, Trash2 } from 'lucide-react'
import type { Basis, Charge, ChargeGroup, Currency, Modal as Mode, Quote } from '../lib/types'
import { money, num, pct, relDay } from '../lib/format'
import { BASIS, BASIS_FOR, chargeableKg, GROUPS, INCOTERMS, MIN_MARGIN, MODALS, PLACES, priceQuote, quoteMissing, quoteView } from '../lib/rules'
import { byId, dropQuote, duplicateQuote, editQuote, get, isBlankQuote, partyName, reopenQuote, sendQuote, useStore } from '../lib/store'
import { chargeId, suggestCharges } from '../lib/tariffs'
import { go, openDialog } from '../lib/nav'
import { ClientSelect } from '../dialogs/crm'
import { LangPick, QuoteDoc } from '../dialogs/ops'
import type { Lang } from '../lib/i18n'
import { Badge, cx, Empty, Field, LogList, NumInput, PageHead, QUOTE_VIEW, Tabs } from '../ui'

const PART: [string, string][] = [['frete', '#4d8fdb'], ['origem', '#8fbcef'], ['destino', '#c6dcf5'], ['outros', '#8593a5']]
const Section = ({ n, title, sub, children }: { n: number; title: string; sub?: string; children: React.ReactNode }) => (
  <section className="card p-4 sm:p-5"><div className="mb-4 flex flex-wrap items-baseline gap-x-2"><h2 className="h2 flex items-center gap-2"><span className="grid h-6 w-6 place-items-center rounded-full bg-marinho text-[13px] text-white">{n}</span>{title}</h2>{sub && <span className="text-[13px] text-marinho-suave">{sub}</span>}</div>{children}</section>
)

export default function QuotePage({ id, tab }: { id: string; tab: string }) {
  const s = useStore()
  const q = byId(s.quotes, id)
  const [lang, setLang] = useState<Lang>('pt')
  const [tried, setTried] = useState(false)
  // Rascunho que nunca recebeu dados não fica na lista.
  useEffect(() => () => { const x = byId(get().quotes, id); if (x && isBlankQuote(x)) dropQuote(id) }, [id])
  if (!q) return <Empty title="Cotação não encontrada" text="Ela pode ter sido um rascunho vazio, que é descartado ao sair."><a className="btn btn-main" href="#cotacoes">Ver cotações</a></Empty>
  const v = quoteView(q), p = priceQuote(q, s.fx), missing = quoteMissing(q, s.fx), ro = q.status !== 'rascunho'
  const set = (x: Partial<Quote>) => editQuote(id, x)
  const setCargo = (x: Partial<Quote['cargo']>) => set({ cargo: { ...q.cargo, ...x } })
  const setLine = (lid: string, x: Partial<Charge>) => set({ charges: q.charges.map((c) => (c.id === lid ? { ...c, ...x } : c)) })
  const setModal = (m: Mode) => set({ modal: m, charges: suggestCharges(m), transit: { FCL: 18, LCL: 24, AEREO: 3, RODO: 5 }[m], cargo: { ...q.cargo, units: m === 'FCL' || m === 'RODO' ? q.cargo.units || 1 : 0, unitType: m === 'RODO' ? 'Carreta sider' : "40' HC" } })
  const send = () => { setTried(true); if (!missing.length) sendQuote(id) }
  const boxed = q.modal === 'FCL' || q.modal === 'RODO'

  const actions = (
    <>
      {v === 'rascunho' && <button className="btn btn-gold flex-1" onClick={send}><Send size={16} className="hidden sm:block" />Marcar como enviada</button>}
      {v === 'enviada' && <><button className="btn btn-gold flex-1" onClick={() => openDialog({ t: 'approve', id })}><Check size={16} />Aprovar</button><button className="btn border border-white/40 hover:bg-white/10" onClick={() => openDialog({ t: 'refuse', id })}>Recusar</button></>}
      {(v === 'vencida' || v === 'recusada') && <button className="btn btn-gold flex-1" onClick={() => reopenQuote(id)}><RotateCcw size={16} />Reabrir com nova validade</button>}
      {v === 'aprovada' && <a className="btn btn-gold flex-1" href={`#${q.processId}`}>Abrir {q.processId}</a>}
    </>
  )
  return (
    <>
      <a href="#cotacoes" className="link mb-2 inline-flex items-center gap-1 text-[13px]"><ChevronLeft size={15} />Cotações</a>
      <PageHead title={<span className="flex flex-wrap items-center gap-2.5">{id}<Badge tone={QUOTE_VIEW[v][0]}>{QUOTE_VIEW[v][1]}</Badge></span>} sub={ro ? `${partyName(s, q.clientId)} · validade ${relDay(q.validUntil)}` : 'Rascunho salvo automaticamente'}>
        {v === 'enviada' && <button className="btn btn-line" onClick={() => reopenQuote(id)}><Pencil size={15} />Editar</button>}
        <button className="btn btn-line" onClick={() => openDialog({ t: 'summary', id })}><MessageSquareText size={16} />Copiar resumo</button>
        <button className="btn btn-line" onClick={() => go(duplicateQuote(id))}><Copy size={16} />Duplicar cotação</button>
      </PageHead>
      <Tabs value={tab} onChange={(k) => go(k === 'dados' ? id : `${id}-${k}`)} tabs={[{ key: 'dados', label: 'Cotação' }, { key: 'documento', label: 'Documento do cliente' }, { key: 'historico', label: 'Histórico' }]} />
      {tab === 'documento' && <div className="max-w-3xl"><div className="mb-3 flex"><LangPick lang={lang} set={setLang} /></div><QuoteDoc q={q} s={s} lang={lang} /></div>}
      {tab === 'historico' && <div className="card max-w-3xl px-4 py-2"><LogList items={s.log.filter((l) => l.ref === id).map(({ ref: _r, ...l }) => l).reverse()} /></div>}
      {tab === 'dados' && (
        <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
          <fieldset disabled={ro} className="grid gap-4">
            <Section n={1} title="Rota e carga">
              <div className="grid gap-4 sm:grid-cols-6">
                <Field label="Cliente" className="sm:col-span-4"><ClientSelect value={q.clientId} disabled={ro} onChange={(c) => editQuote(id, { clientId: c, terms: byId(get().clients, c)?.terms ?? q.terms })} /></Field>
                <Field label="Incoterm" className="sm:col-span-2"><select className="field" value={q.incoterm} onChange={(e) => set({ incoterm: e.target.value })}>{INCOTERMS.map((i) => <option key={i}>{i}</option>)}</select></Field>
                <div className="sm:col-span-6"><span className="label">Modal{!ro && ' (trocar o modal recarrega os custos sugeridos)'}</span><div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{(Object.keys(MODALS) as Mode[]).map((m) => <button key={m} type="button" aria-pressed={q.modal === m} onClick={() => q.modal !== m && setModal(m)} className={cx('btn', q.modal === m ? 'btn-main disabled:!opacity-100' : 'btn-line')}>{MODALS[m].label}</button>)}</div></div>
                <Field label="Origem" className="sm:col-span-3"><input id="origem" className="field" list="lugares" placeholder="Cidade, porto ou aeroporto" value={q.origin} onChange={(e) => set({ origin: e.target.value })} /></Field>
                <Field label="Destino" className="sm:col-span-3"><input id="destino" className="field" list="lugares" placeholder="Cidade, porto ou aeroporto" value={q.destination} onChange={(e) => set({ destination: e.target.value })} /></Field>
                <datalist id="lugares">{PLACES.map((x) => <option key={x} value={x} />)}</datalist>
                <Field label="Mercadoria" className="sm:col-span-6"><input className="field" value={q.cargo.commodity} onChange={(e) => setCargo({ commodity: e.target.value })} /></Field>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
                {boxed && <><Field label={MODALS[q.modal].unit}><NumInput digits={0} value={q.cargo.units} onChange={(x) => setCargo({ units: Math.min(99, Math.round(x ?? 0)) })} /></Field>
                  <Field label="Tipo"><select className="field" value={q.cargo.unitType} onChange={(e) => setCargo({ unitType: e.target.value })}>{(q.modal === 'FCL' ? ["20' DRY", "40' DRY", "40' HC", "20' REEFER", "40' REEFER", "40' OPEN TOP", "40' FLAT RACK"] : ['Carreta sider', 'Carreta baú', 'Truck', 'Prancha']).map((x) => <option key={x}>{x}</option>)}</select></Field></>}
                {!boxed && <Field label="Volumes"><NumInput digits={0} value={q.cargo.packages} blank="0" onChange={(x) => setCargo({ packages: x ?? 0 })} /></Field>}
                <Field label="Peso bruto (kg)"><NumInput digits={3} id="peso" value={q.cargo.kg} blank="0" onChange={(x) => setCargo({ kg: x ?? 0 })} /></Field>
                <Field label="Cubagem (m³)" hint={q.modal === 'AEREO' && chargeableKg(q.cargo) ? `Peso taxável: ${num(chargeableKg(q.cargo), 1)} kg` : undefined}><NumInput digits={3} value={q.cargo.cbm} blank="0" onChange={(x) => setCargo({ cbm: x ?? 0 })} /></Field>
              </div>
            </Section>
            <Section n={2} title="Custos" sub="Tarifas de exemplo já preenchidas. Ajuste o que precisar.">
              <div className="space-y-4">
                {p.lines.map((l) => (
                  <div key={l.id} data-charge className="grid grid-cols-2 gap-2 border-b border-slate-100 pb-4 last:border-0 last:pb-0 sm:grid-cols-12">
                    <input aria-label="Descrição do custo" className="field col-span-2 sm:col-span-5" placeholder="Descrição" value={l.desc} onChange={(e) => setLine(l.id, { desc: e.target.value })} />
                    <select aria-label="Fornecedor" className={cx('field sm:col-span-4', tried && l.cost > 0 && !l.supplierId && '!border-red-600')} value={l.supplierId} onChange={(e) => setLine(l.id, { supplierId: e.target.value })}><option value="">{l.cost ? 'Escolha o fornecedor' : 'Sem fornecedor'}</option>{s.suppliers.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
                    <select aria-label="Grupo" className="field sm:col-span-3" value={l.group} onChange={(e) => setLine(l.id, { group: e.target.value as ChargeGroup })}>{Object.entries(GROUPS).map(([k, x]) => <option key={k} value={k}>{x}</option>)}</select>
                    <select aria-label="Moeda do custo" className="field sm:col-span-2" value={l.currency} onChange={(e) => setLine(l.id, { currency: e.target.value as Currency })}><option>USD</option><option>BRL</option><option>EUR</option></select>
                    <span className="sm:col-span-3"><NumInput aria-label="Custo unitário" value={l.cost} blank="0,00" onChange={(x) => setLine(l.id, { cost: Math.max(0, x ?? 0) })} /></span>
                    <select aria-label="Base de cálculo" className="field sm:col-span-3" value={l.basis} onChange={(e) => setLine(l.id, { basis: e.target.value as Basis })}>{BASIS_FOR[q.modal].map((b) => <option key={b} value={b}>{BASIS[b]}</option>)}</select>
                    <span className="flex items-center justify-end gap-1 tabular-nums sm:col-span-4"><span className="text-right">{l.qty !== 1 && <span className="text-[13px] text-marinho-suave">{num(l.qty, 2)} x </span>}{money(l.costTotal, l.currency)}</span>{!ro && <button type="button" className="icon-btn" aria-label={`Remover ${l.desc}`} onClick={() => set({ charges: q.charges.filter((c) => c.id !== l.id) })}><Trash2 size={16} /></button>}</span>
                  </div>
                ))}
              </div>
              {!ro && <button type="button" className="btn btn-line mt-4" onClick={() => set({ charges: [...q.charges, { id: chargeId(), desc: '', group: 'outros', supplierId: '', basis: 'embarque', currency: 'USD', cost: 0 }] })}><Plus size={16} />Adicionar custo</button>}
            </Section>
            <Section n={3} title="Venda" sub="O markup vale para todos os itens. Digite um valor na venda para fixar um item.">
              <div className="mb-3 grid grid-cols-2 gap-4 sm:grid-cols-4"><Field label="Markup sobre o custo"><NumInput id="markup" digits={1} suffix="%" value={q.markup} onChange={(x) => set({ markup: Math.min(500, Math.max(0, x ?? 0)) })} /></Field><Field label="Moeda da venda"><select className="field" value={q.currency} onChange={(e) => { const c = e.target.value as Currency; set({ currency: c, charges: q.charges.map((x) => x.fixedSale === undefined ? x : { ...x, fixedSale: Math.round(x.fixedSale * s.fx[q.currency] / s.fx[c] * 100) / 100 }) }) }}><option>USD</option><option>BRL</option><option>EUR</option></select></Field></div>
              <div className="overflow-x-auto"><table className="tbl"><thead><tr><th className="!pl-0">Item</th><th className="num">Custo</th><th className="num">Venda</th><th className="num !pr-0">Margem</th></tr></thead>
                <tbody>{p.lines.map((l) => <tr key={l.id}><td className="min-w-[120px] !pl-0">{l.desc || 'Sem descrição'}{l.fixedSale !== undefined && l.cost > 0 && !ro && <button type="button" className="link block text-[13px]" onClick={() => setLine(l.id, { fixedSale: undefined })}>Voltar ao markup</button>}</td><td className="num whitespace-nowrap">{money(l.costInQuote, q.currency)}</td><td className="w-32 min-w-[104px]"><NumInput aria-label={`Venda de ${l.desc}`} value={l.sale} onChange={(x) => setLine(l.id, { fixedSale: x === undefined ? undefined : Math.max(0, x) })} /></td><td className={cx('num !pr-0', l.sale > 0 && l.marginPct < 0 && 'text-red-700')}>{pct(l.marginPct)}</td></tr>)}</tbody></table></div>
            </Section>
            <Section n={4} title="Condições">
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <Field label="Válida até"><input type="date" className="field" value={q.validUntil} onChange={(e) => set({ validUntil: e.target.value })} /></Field>
                <Field label="Transit time"><NumInput digits={0} suffix="dias" className="!pr-12" value={q.transit} onChange={(x) => set({ transit: x ?? 0 })} /></Field>
                {q.modal === 'FCL' && <Field label="Free time"><NumInput digits={0} suffix="dias" className="!pr-12" value={q.freeDays} onChange={(x) => set({ freeDays: x ?? 0 })} /></Field>}
                <Field label="Pagamento"><NumInput digits={0} suffix="dias" className="!pr-12" value={q.terms} onChange={(x) => set({ terms: x ?? 0 })} /></Field>
                <Field label="Observações para o cliente (opcional)" className="col-span-2 sm:col-span-4"><textarea rows={2} className="field !h-auto py-2" value={q.notes} onChange={(e) => set({ notes: e.target.value })} /></Field>
              </div>
            </Section>
          </fieldset>
          <aside className="sticky bottom-3 z-10 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-xl bg-marinho px-4 py-3 xl:block text-white shadow-lg xl:bottom-auto xl:top-0 xl:p-5" aria-label="Resumo do preço">
            <div className="flex basis-full items-baseline justify-between gap-3 xl:block"><span className="text-slate-300">Venda total</span><div id="venda-total" className="text-2xl font-semibold tabular-nums tracking-tight xl:text-3xl">{money(p.sale, q.currency)}</div></div>
            {q.currency !== 'USD' && <div className="text-right text-[13px] text-slate-300 xl:text-left">{money(p.sale * s.fx[q.currency])}</div>}
            <dl className="flex gap-x-5 gap-y-1 xl:mt-4 xl:block xl:space-y-1.5">
              <div className="hidden gap-1.5 sm:flex xl:justify-between"><dt className="text-slate-300">Custo</dt><dd className="tabular-nums">{money(p.cost, q.currency)}</dd></div>
              <div className="gap-1.5 sm:flex xl:justify-between"><dt className="text-[13px] text-slate-300 sm:text-sm">Margem</dt><dd className={cx('font-semibold tabular-nums', p.marginPct < MIN_MARGIN ? 'text-red-300' : 'text-emerald-300')}>{money(p.profit, q.currency)} <span className="whitespace-nowrap">({pct(p.marginPct)})</span></dd></div>
            </dl>
            <div className="hidden xl:block">
              <Composition p={p} currency={q.currency} />
              {p.sale > 0 && p.marginPct < MIN_MARGIN && <p className="mt-4 rounded-lg bg-amber-100 px-3 py-2 text-[13px] text-amber-900">Margem abaixo do mínimo de {MIN_MARGIN}%.</p>}
              {v === 'rascunho' && !!missing.length && <div className={cx('mt-4 rounded-lg px-3 py-2 text-[13px]', tried ? 'bg-red-50 text-red-800' : 'bg-white/10')}><b className="font-semibold">Falta para enviar</b><ul className="mt-1 space-y-0.5">{missing.map((m) => <li key={m}>{m}</li>)}</ul></div>}
            </div>
            {tried && v === 'rascunho' && !!missing.length && <p role="alert" className="order-last basis-full text-[13px] text-red-300 xl:hidden">Falta: {missing.join('; ')}.</p>}
            <div className="flex gap-2 xl:mt-4 xl:flex-wrap">{actions}</div>
          </aside>
        </div>
      )}
    </>
  )
}

function Composition({ p, currency }: { p: ReturnType<typeof priceQuote>; currency: Currency }) {
  const parts = PART.map(([k, c]) => ({ label: `Custo de ${GROUPS[k as ChargeGroup].toLowerCase()}`, c, v: p.lines.filter((l) => l.group === k).reduce((t, l) => t + l.costInQuote, 0) })).filter((x) => x.v > 0)
  if (p.profit > 0) parts.push({ label: 'Margem', c: '#d19321', v: p.profit })
  const tot = parts.reduce((t, x) => t + x.v, 0)
  if (!tot) return null
  return (
    <div className="mt-4"><div className="mb-2 text-[13px] text-slate-300">Composição do preço</div>
      <div className="flex h-4 gap-[2px] overflow-hidden rounded">{parts.map((x) => <i key={x.label} title={`${x.label}: ${money(x.v, currency)}`} style={{ width: `${(x.v / tot) * 100}%`, background: x.c }} />)}</div>
      {parts.map((x) => <div key={x.label} className="mt-1.5 flex items-center gap-2 text-[13px]"><i className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: x.c }} /><span className="flex-1 text-slate-300">{x.label}</span><span className="tabular-nums">{money(x.v, currency)}</span></div>)}
    </div>
  )
}
