import { useState } from 'react'
import { Copy, MessageSquareText } from 'lucide-react'
import { fmtDay, inQuick, pct, plain, money, type Quick } from '../lib/format'
import { MIN_MARGIN, MODALS, priceQuote, quoteView, type QuoteView } from '../lib/rules'
import { duplicateQuote, partyName, useStore } from '../lib/store'
import { go, openDialog } from '../lib/nav'
import { startQuote } from '../lib/start'
import { Badge, byCurrency, cx, Empty, Filters, PageHead, Pick, QUOTE_VIEW } from '../ui'

export default function Quotes() {
  const s = useStore()
  const [quick, setQuick] = useState<Quick>('todos'), [q, setQ] = useState(''), [st, setSt] = useState('')
  const rows = s.quotes.map((x) => ({ x, v: quoteView(x), p: priceQuote(x, s.fx), n: partyName(s, x.clientId) }))
    .filter((r) => (!st || r.v === st) && inQuick(quick === 'atrasados' ? r.x.validUntil : r.x.createdAt, quick, r.x.status === 'enviada') && plain(`${r.x.id} ${r.n} ${r.x.origin} ${r.x.destination}`).includes(plain(q))).reverse()
  const sale = byCurrency(rows.map((r) => ({ currency: r.x.currency, value: r.p.sale })), s.fx)
  return (
    <>
      <PageHead title="Cotações" sub="“Atrasados” mostra as enviadas com validade vencida. Os outros filtros usam a data de criação." />
      <Filters quick={quick} onQuick={setQuick} search={q} onSearch={setQ} placeholder="Buscar número, cliente ou rota"><Pick label="Status" value={st} onChange={setSt} all="Todos os status" options={(Object.keys(QUOTE_VIEW) as QuoteView[]).map((k) => [k, QUOTE_VIEW[k][1]])} /></Filters>
      <div className="card overflow-hidden"><div className="overflow-x-auto">
        {rows.length ? <table className="tbl"><thead><tr><th>Cotação</th><th>Rota</th><th>Modal</th><th>Válida até</th><th>Status</th><th className="num">Venda</th><th className="num">Margem</th><th className="fix" /></tr></thead>
          <tbody>{rows.map(({ x, v, p, n }) => (
            <tr key={x.id}><td className="whitespace-nowrap"><a className="link" href={`#${x.id}`}>{x.id}</a><span className="block text-[13px] text-marinho-suave">{n}</span></td>
              <td className="min-w-[190px]">{x.origin.split(' (')[0] || '—'} → {x.destination.split(' (')[0] || '—'}</td><td className="whitespace-nowrap">{MODALS[x.modal].label}</td><td>{fmtDay(x.validUntil)}</td><td><Badge tone={QUOTE_VIEW[v][0]}>{QUOTE_VIEW[v][1]}</Badge></td>
              <td className="num whitespace-nowrap">{money(p.sale, x.currency)}</td><td className={cx('num', p.marginPct < MIN_MARGIN && 'text-red-700')}>{pct(p.marginPct)}</td>
              <td className="fix"><span className="flex justify-end gap-1">{v === 'enviada' && <button className="btn btn-line btn-sm" onClick={() => openDialog({ t: 'approve', id: x.id })}>Aprovar</button>}<button className="icon-btn" title="Copiar resumo" aria-label={`Copiar resumo da ${x.id}`} onClick={() => openDialog({ t: 'summary', id: x.id })}><MessageSquareText size={16} /></button><button className="icon-btn" title="Duplicar" aria-label={`Duplicar ${x.id}`} onClick={() => go(duplicateQuote(x.id))}><Copy size={16} /></button></span></td></tr>))}</tbody>
          <tfoot><tr><td colSpan={5}>{rows.length} cotações{sale.detail && ` · ${sale.detail}`}</td><td className="num whitespace-nowrap">{sale.usd}</td><td colSpan={2} /></tr></tfoot></table>
          : <Empty title="Nenhuma cotação encontrada" text="Mude o filtro ou comece uma cotação nova. As tarifas de exemplo já vêm preenchidas."><button className="btn btn-gold" onClick={() => startQuote()}>Nova cotação</button></Empty>}
      </div></div>
    </>
  )
}
