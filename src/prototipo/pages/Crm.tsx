import { useState } from 'react'
import { CalendarPlus, FilePlus2, Plus } from 'lucide-react'
import type { Deal, Stage } from '../lib/types'
import { addDays, fmtShort, inQuick, money0, pct, plain, relDay, today, type Quick } from '../lib/format'
import { crmStats, dealAlerts, isOpenDeal, nextActivity, OWNERS, STAGES } from '../lib/rules'
import { partyName, toggleActivity, useStore } from '../lib/store'
import { go, openDialog } from '../lib/nav'
import { startQuote } from '../lib/start'
import { ACTIVITY, tryMoveDeal } from '../dialogs/crm'
import { ClientsTable } from './Registry'
import { Badge, Board, cx, Empty, Filters, PageHead, Pick, Stat, Stats, Tabs } from '../ui'

export default function Crm({ tab }: { tab: string }) {
  const s = useStore()
  const st = crmStats(s.deals)
  const late = s.activities.filter((a) => !a.doneAt && a.due <= today()).length
  return (
    <>
      <PageHead title="CRM"><button className="btn btn-line" onClick={() => openDialog({ t: 'activity' })}><CalendarPlus size={16} />Nova atividade</button><button className="btn btn-main" onClick={() => openDialog({ t: 'deal' })}><Plus size={16} />Nova oportunidade</button></PageHead>
      <Stats>
        <Stat label="Funil total" value={money0(st.total)} /><Stat label="Valor ponderado" value={money0(st.weighted)} sub="pela chance de cada etapa" /><Stat label="Conversão" value={pct(st.conversion)} sub="ganhos sobre encerrados" /><Stat label="Ticket médio" value={money0(st.ticket)} /><Stat label="Ganho no mês" value={money0(st.wonMonth)} />
      </Stats>
      <Tabs value={tab} onChange={(k) => go(k === 'funil' ? 'crm' : `crm-${k}`)} tabs={[{ key: 'funil', label: 'Funil' }, { key: 'clientes', label: 'Clientes', count: s.clients.length }, { key: 'agenda', label: 'Agenda', count: late }]} />
      {tab === 'agenda' ? <Agenda /> : tab === 'clientes' ? <Clients /> : <Funnel />}
    </>
  )
}

function Funnel() {
  const s = useStore()
  const [q, setQ] = useState(''), [owner, setOwner] = useState('')
  const deals = s.deals.filter((d) => (!owner || d.owner === owner) && plain(`${d.title} ${partyName(s, d.clientId)}`).includes(plain(q)))
  const card = (d: Deal) => {
    const n = nextActivity(s.activities, d.id), quote = s.quotes.filter((x) => x.dealId === d.id).pop()
    return (
      <>
        <div><button className="text-left font-medium leading-snug hover:underline" onClick={() => openDialog({ t: 'dealView', id: d.id })}>{d.title}</button></div>
        <button className="link text-left text-[13px]" onClick={() => openDialog({ t: 'sheet', id: d.clientId })}>{partyName(s, d.clientId)}</button>
        <div className="mt-1.5 flex items-center justify-between gap-2"><span className="font-semibold tabular-nums">{money0(d.value)}</span><span className="flex items-center gap-1.5 text-[13px] text-marinho-suave">{fmtShort(d.expected)}</span></div>
                {d.lostReason && <div className="mt-1 text-[13px]">Motivo: {d.lostReason}</div>}
        {isOpenDeal(d) && n && <button className={cx('mt-1.5 block w-full text-left text-[13px] hover:underline', n.due < today() ? 'text-red-700' : 'text-marinho-texto')} onClick={() => openDialog({ t: 'activity', id: n.id })}>{ACTIVITY[n.type].label} {relDay(n.due)}: {n.title}</button>}
        <div className="mt-1.5 flex flex-wrap gap-1">{dealAlerts(d, s.activities).map((a) => a.text === 'Sem próxima ação' ? <button key={a.text} onClick={() => openDialog({ t: 'activity', dealId: d.id })}><Badge wrap tone={a.tone}>{a.text} +</Badge></button> : <Badge key={a.text} tone={a.tone}>{a.text}</Badge>)}</div>
        {quote ? <a href={`#${quote.id}`} className="link mt-1.5 inline-block text-[13px]">{quote.id}</a> : isOpenDeal(d) && <button className="link mt-1.5 inline-flex items-center gap-1 text-[13px]" onClick={() => startQuote({ clientId: d.clientId, dealId: d.id })}><FilePlus2 size={14} />Criar cotação</button>}
      </>
    )
  }
  return (
    <>
      <Filters search={q} onSearch={setQ} placeholder="Buscar oportunidade ou cliente"><Pick label="Responsável" value={owner} onChange={setOwner} all="Todos os responsáveis" options={OWNERS.map((o) => [o, o])} /></Filters>
      <Board onMove={(id, to) => tryMoveDeal(id, to as Stage)} card={card} owner={(d) => d.owner} columns={STAGES.map((x) => { const items = deals.filter((d) => d.stage === x.key); return { key: x.key, label: x.label, items, foot: x.key === 'novo' && <button className="btn btn-text btn-sm mt-2 w-full" onClick={() => openDialog({ t: 'deal' })}><Plus size={15} />Nova oportunidade</button>, sub: `${money0(items.reduce((t, d) => t + d.value, 0))} · ${x.prob}%` } })} />
    </>
  )
}

function Clients() {
  const s = useStore()
  const [q, setQ] = useState(''), [st, setSt] = useState('')
  const list = s.clients.filter((c) => (!st || c.status === st) && plain(`${c.name} ${c.contact} ${c.country}`).includes(plain(q))).sort((a, b) => a.name.localeCompare(b.name))
  return (
    <>
      <Filters search={q} onSearch={setQ} placeholder="Buscar empresa, contato ou país"><Pick label="Situação" value={st} onChange={setSt} all="Clientes e leads" options={[['cliente', 'Só clientes'], ['lead', 'Só leads']]} /><button className="btn btn-line" onClick={() => openDialog({ t: 'client' })}><Plus size={16} />Novo cliente</button></Filters>
      <div className="card overflow-hidden"><div className="overflow-x-auto">{list.length ? <ClientsTable list={list} /> : <Empty title="Ninguém com esse nome" text="Confira a busca ou cadastre um novo cliente." />}</div></div>
    </>
  )
}

function Agenda() {
  const s = useStore()
  const [quick, setQuick] = useState<Quick>('todos'), [q, setQ] = useState(''), [type, setType] = useState('')
  const now = today()
  const list = s.activities.filter((a) => (!type || a.type === type) && inQuick(a.due, quick, !a.doneAt) && plain(`${a.title} ${partyName(s, a.clientId)}`).includes(plain(q))).sort((a, b) => (a.due + (a.time ?? '99')).localeCompare(b.due + (b.time ?? '99')))
  const groups = [
    ['Atrasadas', list.filter((a) => !a.doneAt && a.due < now)], ['Hoje', list.filter((a) => !a.doneAt && a.due === now)], ['Próximos 7 dias', list.filter((a) => !a.doneAt && a.due > now && a.due <= addDays(now, 7))],
    ['Mais adiante', list.filter((a) => !a.doneAt && a.due > addDays(now, 7))], ['Concluídas', list.filter((a) => a.doneAt).reverse()],
  ] as const
  return (
    <>
      <Filters quick={quick} onQuick={setQuick} search={q} onSearch={setQ} placeholder="Buscar atividade ou cliente"><Pick label="Tipo" value={type} onChange={setType} all="Todos os tipos" options={Object.entries(ACTIVITY).map(([k, v]) => [k, v.label])} /></Filters>
      <div className="card">
        {groups.filter(([, l]) => l.length).map(([g, l]) => (
          <section key={g} className="border-b border-slate-200 px-4 py-3 last:border-0">
            <h2 className={cx('font-semibold', g === 'Atrasadas' ? 'text-red-700' : 'text-marinho')}>{g} <span className="font-normal text-marinho-suave">{l.length}</span></h2>
            {l.map((a) => { const { Icon, label } = ACTIVITY[a.type]; return (
              <div key={a.id} className="flex items-center gap-3 border-b border-slate-100 py-1.5 last:border-0">
                <label className="flex h-11 w-8 shrink-0 cursor-pointer items-center justify-center"><input type="checkbox" className="h-5 w-5 accent-[#042346]" checked={!!a.doneAt} onChange={() => toggleActivity(a.id)} aria-label={`Concluir ${a.title}`} /></label>
                <Icon size={17} className="shrink-0 text-marinho-suave" aria-label={label} />
                <button className="flex-1 text-left" onClick={() => openDialog({ t: 'activity', id: a.id })}><span className={cx('block', a.doneAt && 'text-marinho-suave line-through')}>{a.title}</span><span className="block text-[13px] text-marinho-suave">{partyName(s, a.clientId)} · {a.owner}</span></button>
                <span className="shrink-0 text-right text-[13px] tabular-nums text-marinho-suave">{fmtShort(a.due)}{a.time && <span className="block">{a.time}</span>}</span>
              </div>) })}
          </section>
        ))}
        {!list.length && <Empty title="Nenhuma atividade aqui" text="Marque uma ligação, reunião ou tarefa para não perder o próximo contato."><button className="btn btn-main" onClick={() => openDialog({ t: 'activity' })}>Nova atividade</button></Empty>}
      </div>
    </>
  )
}
