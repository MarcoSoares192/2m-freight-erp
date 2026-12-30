import { useState } from 'react'
import { Pencil, Plus } from 'lucide-react'
import type { Client } from '../lib/types'
import { money, money0, plain, relDay, today } from '../lib/format'
import { balance, isOpenDeal } from '../lib/rules'
import { useStore } from '../lib/store'
import { go, openDialog } from '../lib/nav'
import { Badge, byCurrency, cx, Empty, Filters, PageHead, Tabs } from '../ui'

export function ClientsTable({ list }: { list: Client[] }) {
  const s = useStore(), now = today()
  return (
    <table className="tbl"><thead><tr><th>Empresa</th><th>País</th><th>Situação</th><th className="num">Em negociação</th><th className="num">A receber</th><th>Última interação</th><th>Próxima ação</th><th className="fix" /></tr></thead><tbody>{list.map((c) => {
      const acts = s.activities.filter((a) => a.clientId === c.id), last = acts.filter((a) => a.doneAt).map((a) => a.doneAt!).sort().pop(), next = acts.filter((a) => !a.doneAt).sort((a, b) => a.due.localeCompare(b.due))[0]
      return (
        <tr key={c.id}><td className="min-w-[170px]"><button className="link text-left" onClick={() => openDialog({ t: 'sheet', id: c.id })}>{c.name}</button><span className="block text-[13px] text-marinho-suave">{c.contact}</span></td><td>{c.country}</td><td><Badge tone={c.status === 'cliente' ? 'ok' : 'warn'}>{c.status === 'cliente' ? 'Cliente' : 'Lead'}</Badge></td>
          <td className="num whitespace-nowrap">{money0(s.deals.filter((d) => d.clientId === c.id && isOpenDeal(d)).reduce((t, d) => t + d.value, 0))}</td><td className="num whitespace-nowrap">{byCurrency(s.entries.filter((e) => e.partyId === c.id && e.kind === 'receber').map((e) => ({ currency: e.currency, value: balance(e) })), s.fx, 0).usd}</td>
          <td className="whitespace-nowrap text-marinho-suave">{last ? relDay(last) : 'Nenhuma'}</td><td className="min-w-[170px]">{next ? <button className={cx('text-left hover:underline', next.due < now && 'text-red-700')} onClick={() => openDialog({ t: 'activity', id: next.id })}>{relDay(next.due)}: {next.title}</button> : <button className="link" onClick={() => openDialog({ t: 'activity', clientId: c.id })}>Agendar</button>}</td>
          <td className="fix text-right"><button className="icon-btn" aria-label={`Editar ${c.name}`} onClick={() => openDialog({ t: 'client', id: c.id })}><Pencil size={16} /></button></td></tr>)
    })}</tbody></table>
  )
}

export default function Registry({ tab }: { tab: string }) {
  const s = useStore()
  const [q, setQ] = useState('')
  const cl = s.clients.filter((c) => plain(`${c.name} ${c.contact} ${c.country}`).includes(plain(q))), su = s.suppliers.filter((c) => plain(`${c.name} ${c.kind} ${c.country}`).includes(plain(q)))
  const add = () => openDialog({ t: tab === 'clientes' ? 'client' : 'supplier' })
  return (
    <>
      <PageHead title="Cadastros">{tab !== 'cambio' && <button className="btn btn-main" onClick={add}><Plus size={16} />{tab === 'clientes' ? 'Novo cliente' : 'Novo fornecedor'}</button>}</PageHead>
      <Tabs value={tab} onChange={(k) => { setQ(''); go(k === 'clientes' ? 'cadastros' : `cadastros-${k}`) }} tabs={[{ key: 'clientes', label: 'Clientes e leads', count: s.clients.length }, { key: 'fornecedores', label: 'Fornecedores e parceiros', count: s.suppliers.length }, { key: 'cambio', label: 'Câmbio' }]} />
      {tab === 'cambio' ? <div className="card max-w-lg p-4 sm:p-5"><h2 className="h2">Câmbio de exemplo</h2><p className="mb-3 text-marinho-suave">No sistema final, a taxa do dia fica registrada em cada baixa.</p>{(['BRL', 'EUR'] as const).map((c) => <div key={c} className="flex justify-between border-t border-slate-100 py-2.5"><span>1 {c}</span><span className="font-medium tabular-nums">{money(s.fx[c], 'USD', 4)}</span></div>)}</div> : <>
        <Filters search={q} onSearch={setQ} placeholder="Buscar nome, contato ou país" />
        <div className="card overflow-hidden"><div className="overflow-x-auto">
          {tab === 'clientes' ? <ClientsTable list={cl} />
            : <table className="tbl"><thead><tr><th>Nome</th><th>Tipo</th><th>País</th><th>Prazo</th><th className="num">A pagar</th><th className="fix" /></tr></thead><tbody>{su.map((c) => <tr key={c.id}><td className="font-medium">{c.name}</td><td>{c.kind}</td><td>{c.country}</td><td className="whitespace-nowrap">{c.terms} dias</td><td className="num whitespace-nowrap">{byCurrency(s.entries.filter((e) => e.partyId === c.id && e.kind === 'pagar').map((e) => ({ currency: e.currency, value: balance(e) })), s.fx).usd}</td><td className="fix text-right"><button className="icon-btn" aria-label={`Editar ${c.name}`} onClick={() => openDialog({ t: 'supplier', id: c.id })}><Pencil size={16} /></button></td></tr>)}</tbody></table>}
          {!(tab === 'clientes' ? cl : su).length && <Empty title="Ninguém com esse nome" text="Confira a busca ou faça um cadastro novo. Só o nome é obrigatório."><button className="btn btn-main" onClick={add}>Cadastrar</button></Empty>}
        </div></div></>}
    </>
  )
}
