import { useEffect, useMemo, useRef, useState } from 'react'
import { BookUser, Building2, FileText, LayoutDashboard, Menu, Plus, RotateCcw, Search, Ship, Wallet, X } from 'lucide-react'
import logo from './assets/logo-2m.png'
import { cx } from './ui'
import { t } from './lib/i18n'
import { go, openDialog, useDialogs, useRoute } from './lib/nav'
import { dismiss, useStore, useToasts } from './lib/store'
import { search, type Hit } from './lib/search'
import { startQuote } from './lib/start'
import { today } from './lib/format'
import { entryView, processAlerts, quoteView } from './lib/rules'
import { DialogHost } from './dialogs/host'
import Dashboard from './pages/Dashboard'
import Crm from './pages/Crm'
import Quotes from './pages/Quotes'
import QuotePage from './pages/QuotePage'
import Processes from './pages/Processes'
import ProcessPage from './pages/ProcessPage'
import Finance from './pages/Finance'
import Registry from './pages/Registry'


function GlobalSearch() {
  const s = useStore()
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const [at, setAt] = useState(0)
  const ref = useRef<HTMLInputElement>(null)
  const hits = useMemo(() => search(s, q), [s, q])
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement
      if (e.key === '/' && !e.ctrlKey && !e.metaKey && !/INPUT|TEXTAREA|SELECT/.test(el.tagName) && !document.querySelector('[role=dialog]')) { e.preventDefault(); ref.current?.focus() }
    }
    addEventListener('keydown', f); return () => removeEventListener('keydown', f)
  }, [])
  const pick = (h: Hit) => {
    setQ(''); setOpen(false); ref.current?.blur()
    if (h.open.go) go(h.open.go)
    else if (h.open.client) openDialog({ t: 'sheet', id: h.open.client })
    else if (h.open.entry) openDialog({ t: 'entryView', id: h.open.entry })
  }
  const show = open && q.trim().length > 1
  return (
    <div className="relative order-last flex-1 basis-full sm:order-none sm:max-w-xl sm:basis-0">
      <Search size={17} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-marinho-suave" />
      <input ref={ref} type="search" id="busca" role="combobox" aria-expanded={show} aria-controls="busca-lista" aria-label={t('top.search')} placeholder={t('top.search')} value={q} autoComplete="off"
        onChange={(e) => { setQ(e.target.value); setAt(0); setOpen(true) }} onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setAt(Math.min(at + 1, hits.length - 1)) }
          if (e.key === 'ArrowUp') { e.preventDefault(); setAt(Math.max(at - 1, 0)) }
          if (e.key === 'Enter' && hits[at]) pick(hits[at])
          if (e.key === 'Escape') { setQ(''); ref.current?.blur() }
        }} className="field pl-9 pr-9 text-ellipsis" />
      {!q && <kbd className="pointer-events-none absolute right-2.5 top-1/2 hidden -translate-y-1/2 rounded border border-slate-300 px-1.5 text-[13px] text-marinho-suave sm:block">/</kbd>}
      {show && (
        <ul id="busca-lista" role="listbox" className="absolute inset-x-0 top-full z-30 mt-1 max-h-[60vh] overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 shadow-lg">
          {hits.map((h, i) => (
            <li key={h.kind + h.id} role="option" aria-selected={i === at}>
              <button onMouseDown={(e) => e.preventDefault()} onClick={() => pick(h)} onMouseEnter={() => setAt(i)} className={cx('flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left', i === at && 'bg-slate-100')}>
                <span className="w-16 shrink-0 text-[13px] text-marinho-suave">{h.kind}</span>
                <span className="flex-1"><span className="block truncate font-medium">{h.title}</span><span className="block truncate text-[13px] text-marinho-suave">{h.sub}</span></span>
              </button>
            </li>
          ))}
          {!hits.length && <li className="px-3 py-4 text-marinho-suave">Nada encontrado para “{q}”. Tente o número do processo, do BL ou o nome do cliente.</li>}
        </ul>
      )}
    </div>
  )
}

function Nav({ route, onGo }: { route: string; onGo: () => void }) {
  const s = useStore()
  const now = today()
  const items = [
    { to: 'dashboard', label: t('nav.dashboard'), Icon: LayoutDashboard, on: route === 'dashboard', n: 0, hint: '' },
    { to: 'crm', label: t('nav.crm'), Icon: BookUser, on: route.startsWith('crm'), n: s.activities.filter((a) => !a.doneAt && a.due <= now).length, hint: 'atividades para hoje ou atrasadas' },
    { to: 'cotacoes', label: t('nav.quotes'), Icon: FileText, on: route.startsWith('cotacoes') || route.startsWith('COT-'), n: s.quotes.filter((q) => ['enviada', 'vencida'].includes(quoteView(q))).length, hint: 'aguardando resposta' },
    { to: 'processos', label: t('nav.processes'), Icon: Ship, on: route.startsWith('processos') || route.startsWith('PR-'), n: s.processes.filter((p) => processAlerts(p).length).length, hint: 'com alerta' },
    { to: 'financeiro', label: t('nav.finance'), Icon: Wallet, on: route.startsWith('financeiro'), n: s.entries.filter((e) => entryView(e) === 'vencida').length, hint: 'vencidas' },
    { to: 'cadastros', label: t('nav.registry'), Icon: Building2, on: route.startsWith('cadastros'), n: 0, hint: '' },
  ]
  return (
    <>
      <div className="border-b-4 border-ouro bg-white px-5 py-3"><img src={logo} alt="2M Freight and Logistics" className="mx-auto h-auto w-full max-w-[160px]" /></div>
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 pt-4" aria-label="Principal">
        {items.map(({ to, label, Icon, on, n, hint }) => (
          <a key={to} href={`#${to}`} onClick={onGo} aria-current={on ? 'page' : undefined}
            className={cx('flex min-h-[44px] items-center gap-3 rounded-lg px-3 font-medium', on ? 'bg-white/10 text-white shadow-[inset_3px_0_0_#d19321]' : 'text-slate-300 hover:bg-white/5 hover:text-white')}>
            <Icon size={18} className={on ? 'text-ouro' : ''} /><span className="flex-1">{label}</span>
            {n > 0 && <span title={`${n} ${hint}`} aria-label={`${n} ${hint}`} className={cx('rounded-md px-1.5 text-[13px] tabular-nums', 'bg-ouro/25 text-[#f0bd5e]')}>{n}</span>}
          </a>
        ))}
      </nav>
      <div className="p-4 text-[13px] text-slate-300">
        <p>Protótipo com dados fictícios. O que você alterar fica só neste navegador.</p>
        <button onClick={() => { onGo(); openDialog({ t: 'reset' }) }} className="mt-2 inline-flex min-h-[32px] items-center gap-1.5 font-medium text-white underline-offset-2 hover:underline"><RotateCcw size={14} />Restaurar exemplo</button>
      </div>
    </>
  )
}

function Toasts() {
  const list = useToasts()
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-4 top-[116px] z-[60] sm:bottom-4 sm:top-auto flex flex-col items-center gap-2">
      {list.map((x) => (
        <div key={x.id} data-toast className="pointer-events-auto flex max-w-full items-center gap-3 rounded-lg bg-marinho py-1.5 pl-4 pr-1.5 text-white shadow-lg">
          <span className="py-1">{x.text}</span>
          {x.undo && <button className="min-h-[32px] rounded px-2 font-semibold text-[#f0bd5e]" onClick={() => { dismiss(x.id); x.undo!() }}>Desfazer</button>}
          <button className="flex h-8 w-8 items-center justify-center rounded hover:bg-white/10" aria-label="Fechar aviso" onClick={() => dismiss(x.id)}><X size={15} /></button>
        </div>
      ))}
    </div>
  )
}

export default function App() {
  const route = useRoute()
  const dialogs = useDialogs()
  const [menu, setMenu] = useState(false)
  const main = useRef<HTMLElement>(null)
  const page = route.replace(/^((?:PR|COT)-\d+-\d+).*/, '$1')
  useEffect(() => { main.current?.scrollTo(0, 0); setMenu(false) }, [page])
  const rec = /^(PR|COT)-\d+-\d+/.exec(route)
  let view = <Dashboard />
  if (rec?.[1] === 'COT') view = <QuotePage key={rec[0]} id={rec[0]} tab={route.slice(rec[0].length + 1) || 'dados'} />
  else if (rec?.[1] === 'PR') view = <ProcessPage key={rec[0]} id={rec[0]} tab={route.slice(rec[0].length + 1) || 'resumo'} />
  else if (route.startsWith('crm')) view = <Crm tab={route.split('-')[1] ?? 'funil'} />
  else if (route === 'cotacoes') view = <Quotes />
  else if (route.startsWith('processos')) view = <Processes mode={route.split('-')[1] ?? 'quadro'} />
  else if (route.startsWith('financeiro')) view = <Finance tab={route.split('-')[1] === 'receber' ? 'receber' : 'pagar'} />
  else if (route.startsWith('cadastros')) view = <Registry tab={route.split('-')[1] ?? 'clientes'} />
  return (
    <div className="flex h-full">
      <aside className="hidden w-60 shrink-0 flex-col bg-marinho lg:flex"><Nav route={route} onGo={() => {}} /></aside>
      {menu && (
        <div className="fixed inset-0 z-40 flex lg:hidden" onKeyDown={(e) => e.key === 'Escape' && setMenu(false)}>
          <aside className="flex w-64 flex-col bg-marinho"><Nav route={route} onGo={() => setMenu(false)} /></aside>
          <button className="flex-1 bg-marinho/40" aria-label="Fechar menu" onClick={() => setMenu(false)} />
        </div>
      )}
      <div className="flex flex-1 flex-col">
        <header className="z-20 flex flex-wrap items-center gap-2 border-b border-slate-200 bg-white px-4 py-2.5 md:px-6">
          <button className="icon-btn -ml-2 lg:hidden" aria-label="Abrir menu" onClick={() => setMenu(true)}><Menu size={20} /></button>
          <GlobalSearch />
          <div className="ml-auto flex gap-2">
            <button className="btn btn-gold" onClick={() => startQuote()}><Plus size={16} />{t('top.newQuote')}</button>
            <button className="btn btn-line" onClick={() => openDialog({ t: 'entry' })}><Plus size={16} />{t('top.newEntry')}</button>
          </div>
        </header>
        <main ref={main} className="relative flex-1 overflow-y-auto overflow-x-clip px-4 pb-24 pt-5 md:px-6"><div className="mx-auto max-w-[1440px]">{view}</div></main>
      </div>
      {dialogs.map((d) => <DialogHost key={d.k} d={d} />)}
      <Toasts />
    </div>
  )
}
