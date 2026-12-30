import { useState } from 'react'
import { Columns3, List, Plus } from 'lucide-react'
import type { Process, ProcessStatus } from '../lib/types'
import { fmtShort, inQuick, plain, type Quick } from '../lib/format'
import { dueDocs, MODALS, nextStatus, processAlerts, PROCESS_STATUS } from '../lib/rules'
import { partyName, useStore } from '../lib/store'
import { go, openDialog } from '../lib/nav'
import { tryMove } from '../dialogs/ops'
import { Badge, Board, cx, Empty, Filters, PageHead, Pick } from '../ui'

const city = (s: string) => s.split(',')[0]
export default function Processes({ mode }: { mode: string }) {
  const s = useStore()
  const [quick, setQuick] = useState<Quick>('todos'), [q, setQ] = useState(''), [st, setSt] = useState(''), [modal, setModal] = useState('')
  // A data que conta é a próxima: saída antes do embarque, chegada depois.
  const key = (p: Process) => (['abertura', 'booking'].includes(p.status) ? p.etd : p.eta)
  const rows = s.processes.filter((p) => (!modal || p.modal === modal) && (!st || p.status === st) && (quick === 'atrasados' ? processAlerts(p).some((a) => a.tone === 'bad') : inQuick(key(p), quick)) &&
    plain(`${p.id} ${partyName(s, p.clientId)} ${p.origin} ${p.destination} ${p.master} ${p.house} ${p.containers.map((c) => c.number).join(' ')}`).includes(plain(q)))
  const Alerts = ({ p }: { p: Process }) => <>{processAlerts(p).map((a) => <Badge wrap key={a.text} tone={a.tone}>{a.text}</Badge>)}</>
  const card = (p: Process) => {
    const d = dueDocs(p).length
    return (
      <>
        <div className="flex flex-wrap items-baseline justify-between gap-x-2"><a href={`#${p.id}`} className="link whitespace-nowrap">{p.id}</a><span className="text-[13px] text-marinho-suave">{MODALS[p.modal].label}</span></div>
        <button className="text-left font-medium hover:underline" onClick={() => openDialog({ t: 'sheet', id: p.clientId })}>{partyName(s, p.clientId)}</button>
        <div className="text-[13px]">{city(p.origin)} → {city(p.destination)}</div>
        <div className="mt-1 text-[13px] tabular-nums text-marinho-suave">ETD {fmtShort(p.etd)} · ETA {fmtShort(p.eta)}</div>
        <div className="mt-1.5 flex flex-wrap gap-1">{d > 0 && <a href={`#${p.id}-carga`}><Badge tone="warn">{d} doc{d > 1 ? 's' : ''} pendente{d > 1 ? 's' : ''}</Badge></a>}<Alerts p={p} /></div>
      </>
    )
  }
  return (
    <>
      <PageHead title="Processos">
        <div className="flex gap-1 rounded-lg bg-slate-200/60 p-1">{([['quadro', 'Quadro', Columns3], ['lista', 'Lista', List]] as const).map(([k, l, I]) => <button key={k} aria-pressed={mode === k} onClick={() => go(k === 'quadro' ? 'processos' : 'processos-lista')} className={cx('flex min-h-[32px] items-center gap-1.5 rounded-md px-3 font-medium', mode === k ? 'bg-white text-marinho shadow-sm' : 'text-marinho-suave')}><I size={16} />{l}</button>)}</div>
        <button className="btn btn-main" onClick={() => openDialog({ t: 'pickQuote' })}><Plus size={16} />Novo processo</button>
      </PageHead>
      <Filters quick={quick} onQuick={setQuick} search={q} onSearch={setQ} placeholder="Buscar número, cliente, BL ou container">
        <Pick label="Modal" value={modal} onChange={setModal} all="Todos os modais" options={Object.entries(MODALS).map(([k, v]) => [k, v.label])} />
        {mode === 'lista' && <Pick label="Status" value={st} onChange={setSt} all="Todos os status" options={PROCESS_STATUS.map((x) => [x.key, x.label])} />}
      </Filters>
      {mode === 'quadro' ? <Board card={card} owner={(p) => p.owner} onMove={(id, to) => tryMove(s, id, to as ProcessStatus)} columns={PROCESS_STATUS.map((x) => ({ key: x.key, label: x.label, items: rows.filter((p) => p.status === x.key) }))} /> : (
        <div className="card overflow-hidden"><div className="overflow-x-auto">
          {rows.length ? <table className="tbl"><thead><tr><th>Processo</th><th>Rota</th><th>Modal</th><th>ETD</th><th>ETA</th><th>Status</th><th>Atenção</th><th className="fix" /></tr></thead><tbody>
            {[...rows].reverse().map((p) => { const n = nextStatus(p.status), d = dueDocs(p).length; return <tr key={p.id}><td className="whitespace-nowrap"><a className="link" href={`#${p.id}`}>{p.id}</a><span className="block text-[13px] text-marinho-suave">{partyName(s, p.clientId)}</span></td><td className="whitespace-nowrap">{city(p.origin)} → {city(p.destination)}</td><td className="whitespace-nowrap">{MODALS[p.modal].label}</td><td>{fmtShort(p.etd)}</td><td>{fmtShort(p.eta)}</td><td><Badge tone={p.status === 'encerrado' ? 'ok' : 'info'}>{PROCESS_STATUS.find((x) => x.key === p.status)!.label}</Badge></td><td><span className="flex flex-wrap gap-1">{d > 0 && <Badge tone="warn">{d} doc. pendente{d > 1 ? 's' : ''}</Badge>}<Alerts p={p} /></span></td><td className="fix text-right">{n && <button className="btn btn-line btn-sm" onClick={() => tryMove(s, p.id, n)}>Avançar</button>}</td></tr> })}
          </tbody><tfoot><tr><td colSpan={8}>{rows.length} processos</td></tr></tfoot></table>
            : <Empty title="Nenhum processo encontrado" text="Processos são abertos quando uma cotação é aprovada."><button className="btn btn-main" onClick={() => openDialog({ t: 'pickQuote' })}>Abrir a partir de uma cotação</button></Empty>}
        </div></div>
      )}
    </>
  )
}
