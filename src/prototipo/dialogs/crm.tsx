import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useState } from 'react'
import { Mail, MapPin, MessageCircle, Phone, Users, CheckSquare, Plus } from 'lucide-react'
import type { ActivityType, Stage } from '../lib/types'
import { addDays, fmtDay, money, money0, relDay, today } from '../lib/format'
import { balance, entryView, isOpenDeal, LOST_REASONS, OWNERS, PROCESS_STATUS, quoteView, STAGES } from '../lib/rules'
import { byId, get, moveDeal, refuseQuote, saveActivity, saveClient, saveDeal, saveSupplier, toast, toggleActivity, useStore } from '../lib/store'
import { closeAll, closeDialog, go, openDialog } from '../lib/nav'
import { startQuote } from '../lib/start'
import { Badge, byCurrency, cx, ENTRY_VIEW, Field, LogList, Modal, NumInput, QUOTE_VIEW, Tabs } from '../ui'

export const ACTIVITY: Record<ActivityType, { label: string; Icon: typeof Phone }> = {
  ligacao: { label: 'Ligação', Icon: Phone }, whatsapp: { label: 'WhatsApp', Icon: MessageCircle }, reuniao: { label: 'Reunião', Icon: Users },
  visita: { label: 'Visita', Icon: MapPin }, email: { label: 'E-mail', Icon: Mail }, tarefa: { label: 'Tarefa', Icon: CheckSquare },
}
const need = (m: string) => z.string().trim().min(1, m)
const Save = ({ form, label = 'Salvar' }: { form: string; label?: string }) => (
  <><button type="button" className="btn btn-line" onClick={closeDialog}>Cancelar</button><button form={form} type="submit" className="btn btn-main">{label}</button></>
)
const Owner = OWNERS.map((o) => <option key={o}>{o}</option>)

export function ClientSelect({ value, onChange, disabled }: { value: string; onChange: (id: string) => void; disabled?: boolean }) {
  const s = useStore()
  return (
    <span className="flex gap-2">
      <select className="field" value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)}>
        <option value="">Escolha o cliente</option>
        {[...s.clients].sort((a, b) => a.name.localeCompare(b.name)).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </select>
      {!disabled && <button type="button" className="btn btn-line" onClick={(e) => { e.preventDefault(); openDialog({ t: 'client', onSaved: onChange }) }}><Plus size={15} />Novo</button>}
    </span>
  )
}

const dealSchema = z.object({ title: need('Dê um nome para a oportunidade'), clientId: need('Escolha o cliente'), value: z.number().min(0), expected: need('Informe a previsão'), owner: z.string() })
export function DealDialog({ id, clientId }: { id?: string; clientId?: string }) {
  const s = useStore()
  const d = byId(s.deals, id)
  const f = useForm<z.infer<typeof dealSchema>>({ resolver: zodResolver(dealSchema), defaultValues: d ?? { title: '', clientId: clientId ?? '', value: 0, expected: addDays(today(), 30), owner: 'Marco' } })
  const e = f.formState.errors
  return (
    <Modal title={d ? 'Editar oportunidade' : 'Nova oportunidade'} onClose={closeDialog} foot={<Save form="fdeal" />}>
      <form id="fdeal" noValidate className="grid gap-4 sm:grid-cols-2" onSubmit={f.handleSubmit((v) => { saveDeal(v, id); closeDialog() })}>
        <Field label="Oportunidade" error={e.title?.message} className="sm:col-span-2"><input autoFocus className="field" placeholder="Ex.: Aéreo semanal Miami x Santiago" {...f.register('title')} /></Field>
        <Field label="Cliente ou lead" error={e.clientId?.message} className="sm:col-span-2"><Controller control={f.control} name="clientId" render={({ field }) => <ClientSelect value={field.value} onChange={field.onChange} />} /></Field>
        <Field label="Valor estimado (USD)"><Controller control={f.control} name="value" render={({ field }) => <NumInput value={field.value} onChange={(v) => field.onChange(v ?? 0)} blank="0,00" />} /></Field>
        <Field label="Previsão de fechamento" error={e.expected?.message}><input type="date" className="field" {...f.register('expected')} /></Field>
        <Field label="Responsável"><select className="field" {...f.register('owner')}>{Owner}</select></Field>
      </form>
    </Modal>
  )
}

/** Move no funil respeitando cotação e motivo de perda. Usado pelo quadro e pela ficha do negócio. */
export function tryMoveDeal(id: string, stage: Stage) {
  const s = get(), d = byId(s.deals, id)!
  if (d.stage === stage) return
  const quotes = s.quotes.filter((x) => x.dealId === id), done = quotes.find((x) => x.status === 'aprovada')
  if (done) return toast(`Negócio fechado: já gerou o processo ${done.processId}`)
  if (stage === 'perdido') return openDialog({ t: 'lost', id })
  const sent = quotes.find((x) => quoteView(x) === 'enviada')
  if (stage === 'ganho' && sent) return openDialog({ t: 'approve', id: sent.id })
  moveDeal(id, stage)
}
export function DealView({ id }: { id: string }) {
  const s = useStore()
  const d = byId(s.deals, id)
  if (!d) return null
  const at = STAGES.findIndex((x) => x.key === d.stage), open = isOpenDeal(d), quotes = s.quotes.filter((q) => q.dealId === id)
  const acts = s.activities.filter((a) => a.dealId === id).sort((a, b) => Number(!!a.doneAt) - Number(!!b.doneAt) || a.due.localeCompare(b.due))
  return (
    <Modal wide title={d.title} sub={<button className="link" onClick={() => openDialog({ t: 'sheet', id: d.clientId })}>{byId(s.clients, d.clientId)?.name}</button>} onClose={closeDialog} foot={<>
      <button className="btn btn-line mr-auto" onClick={() => openDialog({ t: 'deal', id })}>Editar</button>
      {open && <><button className="btn btn-line !text-red-700" onClick={() => tryMoveDeal(id, 'perdido')}>Perdido</button><button className="btn btn-main" onClick={() => tryMoveDeal(id, 'ganho')}>Ganho</button></>}
    </>}>
      <ol className="flex gap-1 overflow-x-auto">{STAGES.slice(0, 5).map((x, i) => <li key={x.key} className="flex-1"><button onClick={() => tryMoveDeal(id, x.key)} aria-current={i === at ? 'step' : undefined} className={cx('min-h-[36px] w-full whitespace-nowrap rounded px-2 text-[13px] font-medium', d.stage !== 'perdido' && i <= at ? 'bg-marinho text-white' : 'bg-slate-100 text-marinho-suave hover:bg-slate-200')}>{x.label}</button></li>)}</ol>
      <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">{[['Valor', money0(d.value)], ['Probabilidade', `${STAGES[at].prob}%`], ['Previsão', fmtDay(d.expected)], ['Responsável', d.owner]].map(([l, v]) => <div key={l}><dt className="text-[13px] text-marinho-suave">{l}</dt><dd className="font-medium">{v}</dd></div>)}</dl>
      {d.lostReason && <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-red-800">Perdido: {d.lostReason}{d.lostNote && `. ${d.lostNote}`}</p>}
      <div className="mt-6 flex items-center"><h3 className="flex-1 font-semibold text-marinho">Cotações</h3><button className="btn btn-text btn-sm" onClick={() => startQuote({ clientId: d.clientId, dealId: open ? id : undefined })}><Plus size={15} />Criar cotação</button></div>
      {quotes.map((q) => <button key={q.id} onClick={() => { closeAll(); go(q.id) }} className="flex w-full items-center gap-3 border-b border-slate-100 py-2.5 text-left"><span className="font-medium">{q.id}</span><span className="flex-1 text-marinho-suave">{q.origin} → {q.destination}</span><Badge tone={QUOTE_VIEW[quoteView(q)][0]}>{QUOTE_VIEW[quoteView(q)][1]}</Badge></button>)}
      {!quotes.length && <p className="py-2 text-marinho-suave">Nenhuma cotação ainda.</p>}
      <div className="mt-6 flex items-center"><h3 className="flex-1 font-semibold text-marinho">Atividades</h3><button className="btn btn-text btn-sm" onClick={() => openDialog({ t: 'activity', dealId: id })}><Plus size={15} />Agendar</button></div>
      {acts.map((a) => { const { Icon } = ACTIVITY[a.type]; return <div key={a.id} className="flex items-center gap-3 border-b border-slate-100 py-1.5"><label className="flex h-10 w-7 items-center"><input type="checkbox" className="h-5 w-5 accent-[#042346]" checked={!!a.doneAt} onChange={() => toggleActivity(a.id)} aria-label={`Concluir ${a.title}`} /></label><Icon size={16} className="text-marinho-suave" /><button className={cx('flex-1 text-left', a.doneAt && 'text-marinho-suave line-through')} onClick={() => openDialog({ t: 'activity', id: a.id })}>{a.title}</button><span className={cx('text-[13px]', !a.doneAt && a.due < today() ? 'text-red-700' : 'text-marinho-suave')}>{relDay(a.due)}</span></div> })}
      {!acts.length && <p className="rounded-lg bg-amber-100 px-3 py-2 text-amber-900">Sem atividades. Agende a próxima ação para não esfriar o negócio.</p>}
    </Modal>
  )
}

const lostSchema = z.object({ reason: need('Escolha o motivo'), note: z.string() })
export function LostDialog({ id, quote }: { id: string; quote?: boolean }) {
  const f = useForm<z.infer<typeof lostSchema>>({ resolver: zodResolver(lostSchema), defaultValues: { reason: '', note: '' } })
  const reason = f.watch('reason')
  return (
    <Modal title={quote ? `Recusar ${id}` : 'Mover para Perdido'} sub="O motivo ajuda a entender por que perdemos negócios." onClose={closeDialog} foot={<Save form="flost" label={quote ? 'Registrar recusa' : 'Mover para Perdido'} />}>
      <form id="flost" noValidate className="grid gap-4" onSubmit={f.handleSubmit((v) => { if (quote) refuseQuote(id, v.reason, v.note); else moveDeal(id, 'perdido', v); closeDialog() })}>
        <fieldset><legend className="label">Motivo</legend><div className="grid grid-cols-2 gap-2">{LOST_REASONS.map((r) => <button key={r} type="button" aria-pressed={reason === r} onClick={() => f.setValue('reason', r, { shouldValidate: true })} className={cx('btn !whitespace-normal leading-tight', reason === r ? 'btn-main' : 'btn-line')}>{r}</button>)}</div>{f.formState.errors.reason && <span role="alert" className="mt-1 block text-[13px] text-red-700">{f.formState.errors.reason.message}</span>}</fieldset>
        <Field label="Observação (opcional)"><textarea rows={3} className="field !h-auto py-2" {...f.register('note')} /></Field>
      </form>
    </Modal>
  )
}

const actSchema = z.object({ type: z.enum(['ligacao', 'whatsapp', 'reuniao', 'visita', 'email', 'tarefa']), title: z.string(), clientId: need('Escolha o cliente'), dealId: z.string(), due: need('Informe a data'), time: z.string(), owner: z.string() })
export function ActivityDialog({ id, clientId, dealId }: { id?: string; clientId?: string; dealId?: string }) {
  const s = useStore()
  const a = byId(s.activities, id)
  const deal = byId(s.deals, dealId)
  const f = useForm<z.infer<typeof actSchema>>({
    resolver: zodResolver(actSchema),
    defaultValues: a ? { ...a, dealId: a.dealId ?? '', time: a.time ?? '' } : { type: 'ligacao', title: '', clientId: deal?.clientId ?? clientId ?? '', dealId: dealId ?? '', due: today(), time: '', owner: deal?.owner ?? 'Marco' },
  })
  const v = f.watch()
  const deals = s.deals.filter((d) => d.clientId === v.clientId)
  return (
    <Modal title={a ? 'Editar atividade' : 'Nova atividade'} onClose={closeDialog} foot={<Save form="fact" />}>
      <form id="fact" noValidate className="grid grid-cols-2 gap-4" onSubmit={f.handleSubmit((x) => {
        saveActivity({ ...x, title: x.title.trim() || ACTIVITY[x.type].label, dealId: x.dealId || undefined, time: x.time || undefined, doneAt: a?.doneAt }, id); closeDialog()
      })}>
        <fieldset className="col-span-2"><legend className="label">Tipo</legend>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
            {(Object.keys(ACTIVITY) as ActivityType[]).map((k) => { const { label, Icon } = ACTIVITY[k]; return (
              <button key={k} type="button" aria-pressed={v.type === k} onClick={() => f.setValue('type', k)} className={cx('flex min-h-[56px] flex-col items-center justify-center gap-1 rounded-lg border text-[13px]', v.type === k ? 'border-marinho bg-marinho text-white' : 'border-slate-300 hover:bg-slate-50')}><Icon size={17} />{label}</button>
            ) })}
          </div>
        </fieldset>
        <Field label="Cliente" error={f.formState.errors.clientId?.message} className="col-span-2"><Controller control={f.control} name="clientId" render={({ field }) => <ClientSelect value={field.value} onChange={(c) => { field.onChange(c); f.setValue('dealId', '') }} />} /></Field>
        <Field label="Assunto (opcional)" className="col-span-2"><input className="field" placeholder="Ex.: Confirmar recebimento da cotação" {...f.register('title')} /></Field>
        <Field label="Data" error={f.formState.errors.due?.message}><input type="date" className="field" {...f.register('due')} /></Field>
        <Field label="Hora (opcional)"><input type="time" className="field" {...f.register('time')} /></Field>
        {deals.length > 0 && <Field label="Oportunidade" className="col-span-2 sm:col-span-1"><select className="field" value={v.dealId} onChange={(e) => f.setValue('dealId', e.target.value)}><option value="">Nenhuma</option>{deals.map((d) => <option key={d.id} value={d.id}>{d.title}</option>)}</select></Field>}
        <Field label="Responsável" className="col-span-2 sm:col-span-1"><select className="field" {...f.register('owner')}>{Owner}</select></Field>
      </form>
    </Modal>
  )
}

const email = z.string().trim().refine((v) => !v || /^\S+@\S+\.\S+$/.test(v), 'E-mail inválido')
const clientSchema = z.object({ name: need('Informe o nome da empresa'), contact: z.string(), phone: z.string(), email, country: z.string(), city: z.string(), taxId: z.string(), terms: z.number().min(0), owner: z.string(), status: z.enum(['lead', 'cliente']) })
export function ClientDialog({ id, onSaved }: { id?: string; onSaved?: (id: string) => void }) {
  const s = useStore()
  const f = useForm<z.infer<typeof clientSchema>>({ resolver: zodResolver(clientSchema), defaultValues: byId(s.clients, id) ?? { name: '', contact: '', phone: '', email: '', country: 'Brasil', city: '', taxId: '', terms: 30, owner: 'Marco', status: 'lead' } })
  const e = f.formState.errors
  return (
    <Modal title={id ? 'Editar cliente' : 'Novo cliente'} sub={id ? undefined : 'Só o nome é obrigatório. O resto pode ser completado depois.'} onClose={closeDialog} foot={<Save form="fcli" />}>
      <form id="fcli" noValidate className="grid gap-4 sm:grid-cols-2" onSubmit={(ev) => { ev.stopPropagation(); void f.handleSubmit((v) => { const n = saveClient(v, id); onSaved?.(n); closeDialog() })(ev) }}>
        <Field label="Empresa" error={e.name?.message} className="sm:col-span-2"><input autoFocus className="field" {...f.register('name')} /></Field>
        <Field label="Contato"><input className="field" {...f.register('contact')} /></Field>
        <Field label="WhatsApp"><input className="field" type="tel" placeholder="+1 305 555 0100" {...f.register('phone')} /></Field>
        <Field label="E-mail" error={e.email?.message}><input className="field" type="email" {...f.register('email')} /></Field>
        <Field label="País"><select className="field" {...f.register('country')}>{['EUA', 'Brasil', 'Chile', 'Argentina', 'Paraguai', 'Uruguai', 'Outro'].map((c) => <option key={c}>{c}</option>)}</select></Field>
        <Field label="Cidade"><input className="field" {...f.register('city')} /></Field>
        <Field label="CNPJ, RUT, CUIT ou EIN"><input className="field" {...f.register('taxId')} /></Field>
        <Field label="Prazo de pagamento padrão"><Controller control={f.control} name="terms" render={({ field }) => <NumInput digits={0} suffix="dias" className="!pr-12" value={field.value} onChange={(v) => field.onChange(v ?? 0)} />} /></Field>
        <Field label="Responsável"><select className="field" {...f.register('owner')}>{Owner}</select></Field>
      </form>
    </Modal>
  )
}

const supSchema = z.object({ name: need('Informe o nome'), kind: z.string(), country: z.string(), email, terms: z.number().min(0) })
export function SupplierDialog({ id }: { id?: string }) {
  const s = useStore()
  const f = useForm<z.infer<typeof supSchema>>({ resolver: zodResolver(supSchema), defaultValues: byId(s.suppliers, id) ?? { name: '', kind: 'Armador', country: 'EUA', email: '', terms: 30 } })
  return (
    <Modal title={id ? 'Editar fornecedor' : 'Novo fornecedor ou parceiro'} onClose={closeDialog} foot={<Save form="fsup" />}>
      <form id="fsup" noValidate className="grid gap-4 sm:grid-cols-2" onSubmit={f.handleSubmit((v) => { saveSupplier(v, id); closeDialog() })}>
        <Field label="Nome" error={f.formState.errors.name?.message} className="sm:col-span-2"><input autoFocus className="field" {...f.register('name')} /></Field>
        <Field label="Tipo"><select className="field" {...f.register('kind')}>{['Armador', 'Companhia aérea', 'Coloader', 'Agente', 'Transportadora', 'Despachante', 'Serviços', 'Interno'].map((c) => <option key={c}>{c}</option>)}</select></Field>
        <Field label="País"><input className="field" {...f.register('country')} /></Field>
        <Field label="E-mail" error={f.formState.errors.email?.message}><input className="field" {...f.register('email')} /></Field>
        <Field label="Prazo de pagamento"><Controller control={f.control} name="terms" render={({ field }) => <NumInput digits={0} suffix="dias" className="!pr-12" value={field.value} onChange={(v) => field.onChange(v ?? 0)} />} /></Field>
      </form>
    </Modal>
  )
}

/** Ficha do cliente: tudo que se relaciona a ele em um lugar só. */
export function ClientSheet({ id }: { id: string }) {
  const s = useStore()
  const [tab, setTab] = useState('dados')
  const c = byId(s.clients, id)
  if (!c) return null
  const deals = s.deals.filter((d) => d.clientId === id), quotes = s.quotes.filter((q) => q.clientId === id), procs = s.processes.filter((p) => p.clientId === id)
  const bills = s.entries.filter((e) => e.partyId === id), acts = s.activities.filter((a) => a.clientId === id && !a.doneAt).sort((a, b) => a.due.localeCompare(b.due))
  const refs = new Set([id, ...[deals, quotes, procs, bills].flatMap((l) => l.map((x) => x.id))])
  const log = s.log.filter((l) => refs.has(l.ref)).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 60)
  const jump = (to: string) => { closeAll(); go(to) }
  const row = 'flex w-full flex-wrap items-center gap-x-3 gap-y-1 border-b border-slate-100 py-3 text-left last:border-0'
  const none = (t: string) => <p className="py-6 text-marinho-suave">{t}</p>
  const open = byCurrency(bills.map((b) => ({ currency: b.currency, value: balance(b) })), s.fx)
  return (
    <Modal wide title={c.name} sub={<span className="flex flex-wrap items-center gap-2"><Badge tone={c.status === 'cliente' ? 'ok' : 'warn'}>{c.status === 'cliente' ? 'Cliente' : 'Lead'}</Badge>{[c.city, c.country].filter(Boolean).join(', ')}</span>} onClose={closeDialog}>
      <div className="mb-4 flex flex-wrap gap-2">
        <button className="btn btn-gold btn-sm" onClick={() => startQuote({ clientId: id })}><Plus size={15} />Nova cotação</button>
        <button className="btn btn-line btn-sm" onClick={() => openDialog({ t: 'activity', clientId: id })}><Plus size={15} />Atividade</button>
        <a className="btn btn-line btn-sm" href={`https://wa.me/?text=${encodeURIComponent(`Olá ${c.contact.split(' ')[0]}, tudo bem? Aqui é da 2M Freight.`)}`} target="_blank" rel="noreferrer"><MessageCircle size={15} />WhatsApp</a>
        <button className="btn btn-line btn-sm" onClick={() => openDialog({ t: 'client', id })}>Editar dados</button>
      </div>
      <Tabs value={tab} onChange={setTab} tabs={[{ key: 'dados', label: 'Dados' }, { key: 'negocios', label: 'Negócios', count: deals.length }, { key: 'cotacoes', label: 'Cotações', count: quotes.length }, { key: 'processos', label: 'Processos', count: procs.length }, { key: 'faturas', label: 'Faturas', count: bills.length }, { key: 'historico', label: 'Histórico' }]} />
      <div className="min-h-[260px]">
        {tab === 'dados' && <>
          <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-3">
            {[['Contato', c.contact], ['WhatsApp', c.phone], ['E-mail', c.email], ['Documento fiscal', c.taxId], ['Prazo de pagamento', `${c.terms} dias`], ['Responsável', c.owner], ['Saldo a receber', open.usd]].map(([l, v]) => <div key={l}><dt className="text-[13px] text-marinho-suave">{l}</dt><dd className="break-words font-medium">{v || '—'}</dd></div>)}
          </dl>
          <h3 className="mt-6 font-semibold text-marinho">Próximas atividades</h3>
          {acts.map((a) => { const { Icon } = ACTIVITY[a.type]; return <div key={a.id} className={row}><Icon size={16} /><span className="flex-1">{a.title}</span><span className={a.due < today() ? 'text-red-700' : 'text-marinho-suave'}>{relDay(a.due)}</span><button className="btn btn-line btn-sm" onClick={() => toggleActivity(a.id)}>Concluir</button></div> })}
          {!acts.length && none('Nenhuma atividade marcada. Crie a próxima ação para não perder o contato.')}
        </>}
        {tab === 'negocios' && (deals.map((d) => <button key={d.id} className={row} onClick={() => openDialog({ t: 'dealView', id: d.id })}><span className="flex-1 font-medium">{d.title}</span><Badge tone={d.stage === 'ganho' ? 'ok' : d.stage === 'perdido' ? 'bad' : 'info'}>{STAGES.find((x) => x.key === d.stage)!.label}</Badge><span className="tabular-nums">{money0(d.value)}</span></button>)) }
        {tab === 'negocios' && !deals.length && none('Sem negócios ainda.')}
        {tab === 'cotacoes' && quotes.map((q) => <button key={q.id} className={row} onClick={() => jump(q.id)}><span className="font-medium">{q.id}</span><span className="flex-1 text-marinho-suave">{q.origin || '—'} → {q.destination || '—'}</span><Badge tone={QUOTE_VIEW[quoteView(q)][0]}>{QUOTE_VIEW[quoteView(q)][1]}</Badge></button>)}
        {tab === 'cotacoes' && !quotes.length && none('Sem cotações. Use “Nova cotação” acima.')}
        {tab === 'processos' && procs.map((p) => <button key={p.id} className={row} onClick={() => jump(p.id)}><span className="font-medium">{p.id}</span><span className="flex-1 text-marinho-suave">{p.origin} → {p.destination}</span><Badge tone={p.status === 'encerrado' ? 'mute' : 'info'}>{PROCESS_STATUS.find((x) => x.key === p.status)!.label}</Badge></button>)}
        {tab === 'processos' && !procs.length && none('Sem processos. Eles são criados quando uma cotação é aprovada.')}
        {tab === 'faturas' && bills.map((b) => <button key={b.id} className={row} onClick={() => openDialog({ t: 'entryView', id: b.id })}><span className="font-medium">{b.id}</span><span className="flex-1 text-marinho-suave">vence {fmtDay(b.due)}</span><Badge tone={ENTRY_VIEW[entryView(b)][0]}>{ENTRY_VIEW[entryView(b)][1]}</Badge><span className="tabular-nums">{money(b.amount, b.currency)}</span></button>)}
        {tab === 'faturas' && !bills.length && none('Sem faturas.')}
        {tab === 'historico' && <LogList items={log.map((l) => ({ ...l, ref: /^(COT|PR|AR|AP)-/.test(l.ref) ? l.ref : undefined as unknown as string }))} />}
      </div>
    </Modal>
  )
}
