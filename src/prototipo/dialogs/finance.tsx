import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useState } from 'react'
import { ArrowDownLeft, ArrowUpRight } from 'lucide-react'
import { addDays, fmtDay, money, today } from '../lib/format'
import { ACCOUNTS, balance, canSettle, CATEGORIES, entryView, paid, settleError } from '../lib/rules'
import { approveEntry, byId, cancelEntry, partyName, reversePayment, saveEntry, settle, useStore } from '../lib/store'
import { closeAll, closeDialog, go, openDialog } from '../lib/nav'
import { Badge, cx, ENTRY_VIEW, Field, LogList, Modal, NumInput } from '../ui'
import type { Currency } from '../lib/types'

const schema = z.object({
  kind: z.enum(['pagar', 'receber']), desc: z.string().trim().min(1, 'Descreva a conta'), partyId: z.string().min(1, 'Escolha o favorecido ou cliente'), category: z.string().min(1),
  doc: z.string(), currency: z.enum(['USD', 'BRL', 'EUR']), amount: z.number({ error: 'Informe o valor' }).positive('Informe um valor maior que zero'), due: z.string().min(1, 'Informe o vencimento'), processId: z.string(),
})
export function EntryDialog({ id, from, kind = 'pagar', processId }: { id?: string; from?: string; kind?: 'pagar' | 'receber'; processId?: string }) {
  const s = useStore()
  const src = byId(s.entries, id ?? from)
  const f = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: src ? { ...src, processId: src.processId ?? '', due: from ? addDays(today(), 30) : src.due, doc: from ? '' : src.doc }
      : { kind, desc: '', partyId: '', category: CATEGORIES[kind][0], doc: '', currency: 'USD', amount: 0, due: addDays(today(), 30), processId: processId ?? '' },
  })
  const v = f.watch(), e = f.formState.errors
  const already = id && src ? paid(src) : 0
  const locked = already > 0
  return (
    <Modal title={id ? `Editar ${id}` : from ? `Duplicar ${from}` : 'Nova conta'} onClose={closeDialog} foot={<><button className="btn btn-line" onClick={closeDialog}>Cancelar</button><button form="fent" type="submit" className="btn btn-main">Salvar</button></>}>
      <form id="fent" noValidate className="grid gap-4 sm:grid-cols-2" onSubmit={f.handleSubmit((x) => {
        if (x.amount < already) return f.setError('amount', { message: `Já foram baixados ${money(already, x.currency)}` })
        saveEntry({ ...x, processId: x.processId || undefined }, id); closeDialog()
      })}>
        {!id && <div className="grid grid-cols-2 gap-2 sm:col-span-2" role="group" aria-label="Tipo de conta">
          {(['pagar', 'receber'] as const).map((k) => <button key={k} type="button" aria-pressed={v.kind === k} onClick={() => { if (v.kind !== k) { f.setValue('kind', k); f.setValue('category', CATEGORIES[k][0]); f.setValue('partyId', '') } }} className={cx('btn', v.kind === k ? 'btn-main' : 'btn-line')}>{k === 'pagar' ? <ArrowUpRight size={16} /> : <ArrowDownLeft size={16} />}{k === 'pagar' ? 'A pagar' : 'A receber'}</button>)}
        </div>}
        <Field label="Descrição" error={e.desc?.message} className="sm:col-span-2"><input autoFocus className="field" {...f.register('desc')} /></Field>
        <Field label={v.kind === 'pagar' ? 'Fornecedor' : 'Cliente'} error={e.partyId?.message} className="sm:col-span-2"><select className="field" value={v.partyId} disabled={locked} onChange={(x) => f.setValue('partyId', x.target.value, { shouldValidate: true })}><option value="">Escolha</option>{(v.kind === 'pagar' ? s.suppliers : s.clients).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>
        <Field label="Valor" error={e.amount?.message}><Controller control={f.control} name="amount" render={({ field }) => <NumInput value={field.value} onChange={(x) => field.onChange(x ?? 0)} blank="0,00" />} /></Field>
        <Field label="Moeda" hint={locked ? 'Já há baixa: a moeda não muda' : undefined}><select className="field" value={v.currency} disabled={locked} onChange={(x) => f.setValue('currency', x.target.value as Currency)}><option>USD</option><option>BRL</option><option>EUR</option></select></Field>
        <Field label="Vencimento" error={e.due?.message}><input type="date" className="field" {...f.register('due')} /></Field>
        <Field label="Categoria"><select className="field" value={v.category} onChange={(x) => f.setValue('category', x.target.value)}>{CATEGORIES[v.kind].map((c) => <option key={c}>{c}</option>)}</select></Field>
        <Field label="Processo (opcional)"><select className="field" value={v.processId} onChange={(x) => f.setValue('processId', x.target.value)}><option value="">Nenhum</option>{s.processes.map((p) => <option key={p.id} value={p.id}>{p.id} · {partyName(s, p.clientId)}</option>)}</select></Field>
        <Field label="Nº da fatura (opcional)"><input className="field" {...f.register('doc')} /></Field>
      </form>
    </Modal>
  )
}

export function SettleDialog({ id }: { id: string }) {
  const s = useStore()
  const e = byId(s.entries, id)!
  const bal = balance(e)
  const [amount, setAmount] = useState<number>(bal)
  const [date, setDate] = useState(today())
  const [account, setAccount] = useState(ACCOUNTS.find((a) => a.currency === e.currency)!.name)
  const [fx, setFx] = useState(s.fx[e.currency])
  const [err, setErr] = useState<Record<string, string>>({})
  const pay = e.kind === 'pagar'
  const submit = () => {
    const x: Record<string, string> = {}
    const m = settleError(e, amount); if (m) x.amount = m
    if (!date) x.date = 'Informe a data'; else if (date > today()) x.date = 'A data não pode ser futura'
    if (!(fx > 0)) x.fx = 'Informe o câmbio'
    setErr(x)
    if (Object.keys(x).length) return
    settle(id, { amount, date, account, fx }); closeDialog()
  }
  return (
    <Modal title={pay ? 'Confirmar pagamento' : 'Confirmar recebimento'} sub={`${id} · ${partyName(s, e.partyId)}`} onClose={closeDialog}
      foot={<><button className="btn btn-line" onClick={closeDialog}>Cancelar</button><button form="fset" type="submit" className="btn btn-main">{pay ? 'Pagar' : 'Receber'} {money(amount || 0, e.currency)}</button></>}>
      <form id="fset" noValidate className="grid gap-4 sm:grid-cols-2" onSubmit={(x) => { x.preventDefault(); submit() }}>
        <Field label={`Valor (${e.currency})`} error={err.amount} hint={amount < bal && amount > 0 ? `Baixa parcial. Ficam ${money(bal - amount, e.currency)} em aberto` : `Saldo: ${money(bal, e.currency)}`}><NumInput value={amount} onChange={(v) => { setAmount(v ?? 0); setErr({}) }} /></Field>
        <Field label="Data" error={err.date}><input type="date" className="field" value={date} max={today()} onChange={(x) => { setDate(x.target.value); setErr({}) }} /></Field>
        <Field label="Conta"><select className="field" value={account} onChange={(x) => setAccount(x.target.value)}>{ACCOUNTS.filter((a) => a.currency === e.currency).map((a) => <option key={a.name}>{a.name}</option>)}</select></Field>
        {e.currency !== 'USD' && <Field label={`Câmbio: 1 ${e.currency} em USD`} error={err.fx} hint={`Equivale a ${money(amount * fx)}`}><NumInput digits={4} value={fx} onChange={(v) => { setFx(v ?? 0); setErr({}) }} /></Field>}
      </form>
    </Modal>
  )
}

export function EntryViewDialog({ id }: { id: string }) {
  const s = useStore()
  const e = byId(s.entries, id)
  if (!e) return null
  const v = ENTRY_VIEW[entryView(e)]
  return (
    <Modal wide title={`${id} · ${e.desc}`} sub={partyName(s, e.partyId)} onClose={closeDialog} foot={<>
      {!e.canceled && !paid(e) && <button className="btn btn-text mr-auto" onClick={() => openDialog({ t: 'cancel', id })}>Cancelar conta</button>}
      {e.processId && <button className="btn btn-line" onClick={() => { closeAll(); go(e.processId!) }}>Abrir {e.processId}</button>}
      {!e.canceled && balance(e) > 0 && <button className="btn btn-line" onClick={() => openDialog({ t: 'entry', id })}>Editar</button>}
      {!e.canceled && !e.approved && <button className="btn btn-gold" onClick={() => approveEntry(id)}>Aprovar pagamento</button>}
      {canSettle(e) && <button className="btn btn-main" onClick={() => openDialog({ t: 'settle', id })}>{e.kind === 'pagar' ? 'Pagar' : 'Receber'}</button>}
    </>}>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4">
        {([['Situação', <Badge tone={v[0]}>{v[1]}</Badge>], ['Valor', money(e.amount, e.currency)], ['Saldo', money(balance(e), e.currency)], ['Vencimento', fmtDay(e.due)], ['Emissão', fmtDay(e.issue)], ['Categoria', e.category], ['Nº da fatura', e.doc || '—'], ['Processo', e.processId ?? '—']] as const).map(([l, x]) => <div key={l}><dt className="text-[13px] text-marinho-suave">{l}</dt><dd className="font-medium tabular-nums">{x}</dd></div>)}
      </dl>
      {e.canceled && <p className="mt-4 rounded-lg bg-slate-100 px-3 py-2">Cancelada: {e.canceled}</p>}
      <h3 className="mt-6 font-semibold text-marinho">Baixas</h3>
      {e.payments.map((p) => (
        <div key={p.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-slate-100 py-2.5">
          <span>{fmtDay(p.date)}</span><span className="flex-1 text-marinho-suave">{p.account}{e.currency !== 'USD' && ` · câmbio ${p.fx.toLocaleString('pt-BR', { maximumFractionDigits: 4 })}`}</span>
          <span className={cx('font-medium tabular-nums', p.reversed && 'text-marinho-suave line-through')}>{money(p.amount, e.currency)}</span>
          {p.reversed ? <Badge tone="mute">Estornada</Badge> : <button className="btn btn-line btn-sm" onClick={() => openDialog({ t: 'reverse', id, paymentId: p.id })}>Estornar</button>}
        </div>
      ))}
      {!e.payments.length && <p className="py-3 text-marinho-suave">Nenhuma baixa registrada.</p>}
      <h3 className="mt-6 font-semibold text-marinho">Histórico</h3>
      <LogList items={s.log.filter((l) => l.ref === id).map(({ ref: _r, ...l }) => l).reverse()} />
    </Modal>
  )
}

export function ReasonDialog({ id, paymentId }: { id: string; paymentId?: string }) {
  const s = useStore()
  const [reason, setReason] = useState('')
  const [err, setErr] = useState('')
  const e = byId(s.entries, id)!
  const p = byId(e.payments, paymentId)
  return (
    <Modal title={p ? `Estornar baixa de ${money(p.amount, e.currency)}?` : `Cancelar ${id}?`} sub={p ? 'O saldo volta a ficar em aberto. A baixa original continua no histórico.' : 'A conta sai dos totais, mas continua registrada. Isso não pode ser desfeito.'} onClose={closeDialog}
      foot={<><button className="btn btn-line" onClick={closeDialog}>Voltar</button><button form="frea" type="submit" className="btn bg-red-700 text-white hover:bg-red-800">{p ? 'Estornar' : 'Cancelar conta'}</button></>}>
      <form id="frea" onSubmit={(x) => { x.preventDefault(); if (!reason.trim()) return setErr('Informe o motivo'); if (p) reversePayment(id, p.id, reason.trim()); else cancelEntry(id, reason.trim()); closeDialog() }}>
        <Field label="Motivo" error={err}><input autoFocus className="field" value={reason} onChange={(x) => { setReason(x.target.value); setErr('') }} /></Field>
      </form>
    </Modal>
  )
}
