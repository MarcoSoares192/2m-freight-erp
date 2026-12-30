import type { State } from './types'
import { plain } from './format'
import { MODALS } from './rules'
import { partyName } from './store'

export interface Hit { kind: string; id: string; title: string; sub: string; open: { go?: string; client?: string; entry?: string } }
export function search(s: State, text: string): Hit[] {
  const q = plain(text.trim()), tight = q.replace(/[\s-]/g, '')
  if (q.length < 2) return []
  const has = (...f: (string | undefined)[]) => f.some((x) => { if (!x) return false; const p = plain(x); return p.includes(q) || (!!tight && p.replace(/[\s-]/g, '').includes(tight)) })
  const out: Hit[] = []
  for (const c of s.clients) if (has(c.name, c.contact, c.email, c.taxId)) out.push({ kind: 'Cliente', id: c.id, title: c.name, sub: `${c.contact} · ${c.country}`, open: { client: c.id } })
  for (const p of s.processes) {
    const box = p.containers.find((c) => has(c.number))
    const n = partyName(s, p.clientId)
    if (box || has(p.id, p.master, p.house, p.booking, n)) out.push({ kind: 'Processo', id: p.id, title: `${p.id} · ${n}`, sub: box ? `Container ${box.number}` : has(p.master) ? `${MODALS[p.modal].master} ${p.master}` : has(p.house) ? `${MODALS[p.modal].house} ${p.house}` : `${p.origin} → ${p.destination}`, open: { go: p.id } })
  }
  for (const x of s.quotes) if (has(x.id, partyName(s, x.clientId))) out.push({ kind: 'Cotação', id: x.id, title: `${x.id} · ${partyName(s, x.clientId)}`, sub: `${x.origin || '—'} → ${x.destination || '—'}`, open: { go: x.id } })
  for (const e of s.entries) if (has(e.id, e.doc)) out.push({ kind: 'Fatura', id: e.id, title: `${e.id} · ${partyName(s, e.partyId)}`, sub: e.desc, open: { entry: e.id } })
  return out.slice(0, 12)
}
