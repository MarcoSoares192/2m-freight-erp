import { useState } from 'react'
import { ArrowRight, Check } from 'lucide-react'
import { fmtDay, money, today, addDays } from '../lib/format'
import { MIN_MARGIN, missingFor, MODALS, priceQuote, PROCESS_STATUS, quoteView, type Missing } from '../lib/rules'
import { approveQuote, byId, editProcess, moveProcess, partyName, reset, toast, toggleDoc, useStore } from '../lib/store'
import { chargeName, t, type Lang } from '../lib/i18n'
import { closeAll, closeDialog, go, openDialog } from '../lib/nav'
import { startQuote } from '../lib/start'
import { cx, Empty, Modal } from '../ui'
import type { Process, ProcessStatus, Quote, State } from '../lib/types'

export function ApproveDialog({ id }: { id: string }) {
  const s = useStore()
  const q = byId(s.quotes, id)!
  const p = priceQuote(q, s.fx)
  const suppliers = new Set(p.lines.filter((l) => l.costTotal > 0).map((l) => `${l.supplierId}|${l.currency}`)).size
  const list = [
    `Abre o processo com rota, carga e condições desta cotação`,
    `Cria a conta a receber de ${money(p.sale, q.currency)}, vencendo em ${fmtDay(addDays(today(), q.terms))}`,
    `Cria ${suppliers} conta${suppliers === 1 ? '' : 's'} a pagar, aguardando aprovação`,
    'Move a oportunidade para Ganho no CRM',
  ]
  return (
    <Modal title={`Aprovar ${id}`} sub={`${partyName(s, q.clientId)} · ${money(p.sale, q.currency)}`} onClose={closeDialog}
      foot={<><button className="btn btn-line" onClick={closeDialog}>Cancelar</button><button className="btn btn-gold" onClick={() => { const n = approveQuote(id); if (n) { closeAll(); go(n) } }}>Aprovar e abrir processo</button></>}>
      <p>O cliente aceitou a proposta. Ao confirmar, o sistema:</p>
      <ul className="mt-3 space-y-2">{list.map((l) => <li key={l} className="flex gap-2"><Check size={17} className="mt-0.5 shrink-0 text-emerald-700" />{l}</li>)}</ul>
      {p.marginPct < MIN_MARGIN && <p className="mt-4 rounded-lg bg-amber-100 px-3 py-2 text-amber-900">A margem está abaixo de {MIN_MARGIN}%.</p>}
    </Modal>
  )
}

export function QuoteDoc({ q, s, lang }: { q: Quote; s: State; lang: Lang }) {
  const p = priceQuote(q, s.fx), c = byId(s.clients, q.clientId), loc = lang === 'en' ? 'en-US' : 'pt-BR'
  const day = (d: string) => (lang === 'en' ? new Date(d + 'T12:00').toLocaleDateString('en-US', { dateStyle: 'medium' }) : fmtDay(d))
  const n = (v: number) => v.toLocaleString(loc)
  const rows: [string, string][] = [
    [t('doc.route', lang), `${q.origin || '—'} → ${q.destination || '—'}`], [t('doc.modal', lang), t(`modal.${q.modal}`, lang)], [t('doc.incoterm', lang), q.incoterm], [t('doc.cargo', lang), q.cargo.commodity || '—'],
    ...(q.modal === 'FCL' || q.modal === 'RODO' ? [[t('doc.units', lang), `${q.cargo.units} x ${q.cargo.unitType}`] as [string, string]] : []),
    [t('doc.weight', lang), `${n(q.cargo.kg)} kg`], [t('doc.volume', lang), `${n(q.cargo.cbm)} m³`],
  ]
  return (
    <div lang={lang} className="rounded-xl border border-slate-200 bg-white p-5 sm:p-8">
      <div className="flex flex-wrap justify-between gap-4 border-b border-slate-200 pb-4"><div><p className="text-xl font-semibold text-marinho">{t('doc.quote', lang)}</p><p className="font-medium">{q.id}</p></div><div className="text-marinho-suave sm:text-right"><p className="font-medium text-marinho">2M Freight & Logistics LLC</p><p>{t('doc.date', lang)}: {day(q.createdAt)}</p><p>{t('doc.valid', lang)}: {day(q.validUntil)}</p></div></div>
      <p className="mt-4"><span className="text-marinho-suave">{t('doc.to', lang)}: </span><span className="font-medium">{c?.name ?? '—'}</span>{c?.contact && `, ${c.contact}`}</p>
      <dl className="mt-4 grid gap-x-6 gap-y-2 sm:grid-cols-2">{rows.map(([l, v]) => <div key={l} className="flex gap-2"><dt className="w-28 shrink-0 text-marinho-suave">{l}</dt><dd className="font-medium">{v}</dd></div>)}</dl>
      <table className="tbl mt-5"><thead><tr><th className="!pl-0">{t('doc.item', lang)}</th><th className="num !pr-0">{t('doc.amount', lang)}</th></tr></thead>
        <tbody>{p.lines.filter((l) => l.sale > 0).map((l) => <tr key={l.id}><td className="!pl-0">{chargeName(l.desc, lang)}</td><td className="num !pr-0">{money(l.sale, q.currency, 2, loc)}</td></tr>)}</tbody>
        <tfoot><tr><td className="!pl-2 text-base">{t('doc.total', lang)}</td><td className="num !pr-2 text-base">{money(p.sale, q.currency, 2, loc)}</td></tr></tfoot></table>
      <p className="mt-4 text-marinho-suave">{t('doc.transit', lang)}: {q.transit} {t('doc.days', lang)}{q.modal === 'FCL' && `. ${t('doc.free', lang)}: ${q.freeDays} ${t('doc.days', lang)}`}. {t('doc.terms', lang)}: {q.terms} {t('doc.termsText', lang)}.</p>
      {q.notes && <p className="mt-2 whitespace-pre-line">{t('doc.notes', lang)}: {q.notes}</p>}
    </div>
  )
}
/** Resumo para o cliente. Nunca inclui custo nem margem. */
export function quoteText(q: Quote, s: State, lang: Lang) {
  const c = byId(s.clients, q.clientId), loc = lang === 'en' ? 'en-US' : 'pt-BR'
  const cargo = [q.cargo.commodity, q.modal === 'FCL' || q.modal === 'RODO' ? `${q.cargo.units} x ${q.cargo.unitType}` : '', q.cargo.kg ? `${q.cargo.kg.toLocaleString(loc)} kg` : '', q.cargo.cbm ? `${q.cargo.cbm.toLocaleString(loc)} m³` : ''].filter(Boolean).join(', ')
  return [
    `${t('doc.hello', lang)}${c?.contact ? ` ${c.contact.split(' ')[0]}` : ''}, ${t('doc.intro', lang)} ${q.id}:`, '',
    `${t('doc.route', lang)}: ${q.origin} → ${q.destination}`, `${t('doc.modal', lang)}: ${t(`modal.${q.modal}`, lang)}, ${q.incoterm}`, `${t('doc.cargo', lang)}: ${cargo}`,
    `${t('doc.total', lang)}: ${money(priceQuote(q, s.fx).sale, q.currency, 2, loc)}`, `${t('doc.transit', lang)}: ${q.transit} ${t('doc.days', lang)}`,
    `${t('doc.valid', lang)}: ${lang === 'en' ? new Date(q.validUntil + 'T12:00').toLocaleDateString('en-US', { dateStyle: 'medium' }) : fmtDay(q.validUntil)}`, '', '2M Freight & Logistics',
  ].join('\n')
}
export const LangPick = ({ lang, set }: { lang: Lang; set: (l: Lang) => void }) => (
  <div className="flex gap-1 rounded-lg bg-slate-200/60 p-1" role="group" aria-label="Idioma do documento">{([['pt', 'Português'], ['en', 'English']] as const).map(([k, l]) => <button key={k} aria-pressed={lang === k} onClick={() => set(k)} className={cx('min-h-[32px] rounded-md px-3 text-[13px] font-medium', lang === k ? 'bg-white text-marinho shadow-sm' : 'text-marinho-suave')}>{l}</button>)}</div>
)
export function SummaryDialog({ id }: { id: string }) {
  const s = useStore()
  const [lang, setLang] = useState<Lang>('pt')
  const text = quoteText(byId(s.quotes, id)!, s, lang)
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); toast('Resumo copiado'); closeDialog() }
    catch { (document.getElementById('resumo') as HTMLTextAreaElement).select(); toast('O navegador bloqueou a cópia. O texto está selecionado: use Copiar') }
  }
  return (
    <Modal title="Copiar resumo" sub="Pronto para WhatsApp ou e-mail, sem custo nem margem." onClose={closeDialog} foot={<><a className="btn btn-line" target="_blank" rel="noreferrer" href={`https://wa.me/?text=${encodeURIComponent(text)}`}>Abrir WhatsApp</a><button className="btn btn-main" onClick={copy}>Copiar texto</button></>}>
      <LangPick lang={lang} set={setLang} />
      <textarea id="resumo" aria-label="Resumo" readOnly rows={12} value={text} className="field mt-3 !h-auto py-2 leading-relaxed" />
    </Modal>
  )
}

export function PickQuoteDialog() {
  const s = useStore()
  const list = s.quotes.filter((q) => quoteView(q) === 'enviada')
  return (
    <Modal title="Abrir processo" sub="O processo nasce de uma cotação aprovada, sem redigitar nada. Escolha qual o cliente aceitou." onClose={closeDialog}>
      {list.map((q) => <button key={q.id} onClick={() => { closeDialog(); openDialog({ t: 'approve', id: q.id }) }} className="flex w-full items-center gap-3 border-b border-slate-100 py-3 text-left last:border-0 hover:bg-slate-50"><span className="flex-1"><span className="block font-medium">{q.id} · {partyName(s, q.clientId)}</span><span className="block text-[13px] text-marinho-suave">{q.origin} → {q.destination}</span></span><span className="tabular-nums">{money(priceQuote(q, s.fx).sale, q.currency)}</span></button>)}
      {!list.length && <Empty title="Nenhuma cotação aguardando resposta" text="Crie uma cotação e marque como enviada para poder aprovar."><button className="btn btn-gold" onClick={() => startQuote()}>Nova cotação</button></Empty>}
    </Modal>
  )
}

/** Resolve um item pendente sem sair do lugar. */
export function MissingItem({ p, m }: { p: Process; m: Missing }) {
  const [v, setV] = useState('')
  const [boxes, setBoxes] = useState(() => p.containers.map((c) => c.number))
  const row = 'flex flex-wrap items-center gap-2 border-b border-slate-100 py-3 last:border-0'
  if (m.kind === 'field') return (
    <form className={row} onSubmit={(e) => { e.preventDefault(); if (v.trim()) { editProcess(p.id, { [m.field]: v.trim() }, `${m.label} informado`); toast(`${m.label} salvo`) } }}>
      <label className="flex-1 basis-40" htmlFor={`m-${m.field}`}>{m.label}</label><input id={`m-${m.field}`} type={m.date ? 'date' : 'text'} max={m.field === 'arrivedAt' ? today() : undefined} className="field !w-44" value={v} onChange={(e) => setV(e.target.value)} /><button className="btn btn-line btn-sm" disabled={!v.trim()}>Salvar</button>
    </form>
  )
  if (m.kind === 'containers') return (
    <form className={row} onSubmit={(e) => { e.preventDefault(); editProcess(p.id, { containers: p.containers.map((c, i) => ({ ...c, number: boxes[i].trim().toUpperCase() })) }, 'Containers informados'); toast('Containers salvos') }}>
      <span className="flex-1 basis-40">{m.label}</span><span className="grid gap-2">{boxes.map((b, i) => <input key={i} aria-label={`Container ${i + 1}`} placeholder="TMFU 000000-0" className="field !w-44" value={b} onChange={(e) => setBoxes(boxes.map((x, j) => (j === i ? e.target.value : x)))} />)}</span><button className="btn btn-line btn-sm" disabled={boxes.every((b) => !b.trim())}>Salvar</button>
    </form>
  )
  return (
    <div className={row}><span className="flex-1">{m.label}</span>
      {m.kind === 'doc' && <button className="btn btn-line btn-sm" onClick={() => toggleDoc(p.id, m.key, m.label)}>Marcar como recebido</button>}
      {m.kind === 'returns' && <button className="btn btn-line btn-sm" onClick={() => { editProcess(p.id, { containers: p.containers.map((c) => ({ ...c, returned: true })) }, 'Containers devolvidos'); toast('Devolução registrada') }}>Registrar devolução</button>}
      {m.kind === 'finance' && <button className="btn btn-line btn-sm" onClick={() => { closeAll(); go(`${p.id}-financeiro`) }}>Ver contas</button>}
    </div>
  )
}
export function AdvanceDialog({ id, to }: { id: string; to: ProcessStatus }) {
  const s = useStore()
  const p = byId(s.processes, id)!
  const miss = missingFor(p, to, s.entries)
  const label = PROCESS_STATUS.find((x) => x.key === to)!.label
  return (
    <Modal title={`Avançar ${id} para ${label}`} sub={miss.length ? `Falta${miss.length > 1 ? 'm' : ''} ${miss.length} ${miss.length > 1 ? 'itens' : 'item'}. Resolva aqui mesmo.` : 'Tudo pronto.'} onClose={closeDialog}
      foot={<><button className="btn btn-line" onClick={closeDialog}>Fechar</button><button className="btn btn-main" disabled={!!miss.length} onClick={() => { moveProcess(id, to); closeDialog() }}>Avançar<ArrowRight size={16} /></button></>}>
      {miss.map((m) => <MissingItem key={m.label} p={p} m={m} />)}
      {!miss.length && <p className="flex items-center gap-2 text-emerald-800"><Check size={18} />Nenhuma pendência para {label}.</p>}
      <p className="mt-3 text-[13px] text-marinho-suave">{MODALS[p.modal].label} · {partyName(s, p.clientId)}</p>
    </Modal>
  )
}
export const tryMove = (s: State, id: string, to: ProcessStatus) => {
  const p = byId(s.processes, id)!
  if (p.status === to) return
  if (missingFor(p, to, s.entries).length) openDialog({ t: 'advance', id, to })
  else moveProcess(id, to)
}
export const ResetDialog = () => (
  <Modal title="Restaurar dados de exemplo?" sub="Tudo que você criou ou alterou no protótipo será apagado deste navegador." onClose={closeDialog} foot={<><button className="btn btn-line" onClick={closeDialog}>Voltar</button><button className="btn btn-main" onClick={() => { reset(); closeAll(); go('dashboard'); toast('Dados de exemplo restaurados') }}>Restaurar</button></>}>{null}</Modal>
)
