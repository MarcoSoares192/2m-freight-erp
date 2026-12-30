import type { ActivityType, Cargo, Client, Currency, Deal, Entry, Modal, Process, ProcessStatus, Quote, QuoteStatus, Stage, State, Supplier } from './types'
import { addDays, round2, today } from './format'
import { buildFromQuote, docsFor, priceQuote, statusIndex } from './rules'
import { suggestCharges } from './tariffs'

/** Dados 100% fictícios, com datas relativas a hoje. */
export function seed(): State {
  const now = today()
  const D = (n: number) => addDays(now, n)
  const yy = now.slice(2, 4)
  const fx = { USD: 1, BRL: 0.185, EUR: 1.15 }

  const client = (id: string, name: string, country: string, city: string, contact: string, phone: string, status: Client['status'], owner = 'Marco', terms = 30): Client =>
    ({ id, name, country, city, contact, phone, status, owner, terms, email: `contato.${id}@example.com`, taxId: '' })
  const clients: Client[] = [
    client('c1', 'Aurora Móveis Ltda', 'Brasil', 'São Paulo', 'Helena Prado', '+55 11 5555-0101', 'cliente'),
    client('c2', 'Pampa Foods SA', 'Argentina', 'Buenos Aires', 'Tomás Ibarra', '+54 11 5555-0102', 'cliente', 'Ana (exemplo)'),
    client('c3', 'Andes Equipos SpA', 'Chile', 'Santiago', 'Camila Rojas', '+56 2 5555-0103', 'cliente'),
    client('c4', 'Guaraní Import SRL', 'Paraguai', 'Assunção', 'Diego Benítez', '+595 21 555-0104', 'cliente', 'Bruno (exemplo)', 15),
    client('c5', 'Río Parts SA', 'Uruguai', 'Montevidéu', 'Lucía Ferrari', '+598 2 555-0105', 'cliente', 'Ana (exemplo)'),
    client('c6', 'Sunshine Medical Supply', 'EUA', 'Miami', 'Karen Miller', '+1 305 555-0106', 'cliente', 'Marco', 15),
    client('c7', 'Vale Verde Agro', 'Brasil', 'Curitiba', 'Rafael Nunes', '+55 41 5555-0107', 'cliente', 'Bruno (exemplo)'),
    client('c8', 'Nova Tech Componentes', 'Brasil', 'Campinas', 'Júlia Tavares', '+55 19 5555-0108', 'lead'),
    client('c9', 'Patagonia Wines', 'Chile', 'Valparaíso', 'Ignacio Vidal', '+56 32 555-0109', 'lead', 'Ana (exemplo)'),
  ]
  const sup = (id: string, name: string, kind: string, country: string, terms = 30): Supplier => ({ id, name, kind, country, terms, email: `${id}@example.com` })
  const suppliers: Supplier[] = [
    sup('s1', 'Atlantic Blue Line', 'Armador', 'EUA'), sup('s2', 'SkyBridge Cargo', 'Companhia aérea', 'EUA', 15), sup('s3', 'OceanShare Consolidators', 'Coloader', 'EUA', 21),
    sup('s4', 'Everglade Trucking', 'Transportadora', 'EUA', 15), sup('s5', 'Rota Sul Transportes', 'Transportadora', 'Brasil', 14), sup('s6', 'Aduana Fácil Despachos', 'Despachante', 'Paraguai', 7),
    sup('s7', 'Hansa Agency GmbH', 'Agente', 'Alemanha'), sup('s8', 'Bayside Office Park', 'Serviços', 'EUA'), sup('s9', 'CloudDesk Software', 'Serviços', 'EUA'), sup('s10', 'Folha de pagamento', 'Interno', 'EUA'),
  ]

  let qn = 101, pn = 131, ar = 201, ap = 301, ln = 0
  const quotes: Quote[] = [], processes: Process[] = [], entries: Entry[] = []
  const log: State['log'] = []
  const note = (ref: string, day: string, text: string, who = 'Marco') => log.push({ id: `g${ln++}`, at: `${day}T${String(9 + (ln % 8)).padStart(2, '0')}:20:00`, who, ref, text })

  const quote = (clientId: string, modal: Modal, origin: string, destination: string, cargo: Partial<Cargo>, status: QuoteStatus, created: number, valid: number, markup = 22, extra: Partial<Quote> = {}) => {
    const c = clients.find((x) => x.id === clientId)!
    const q: Quote = {
      id: `COT-${yy}-0${qn++}`, clientId, modal, origin, destination, status, markup, currency: 'USD', incoterm: 'FOB',
      cargo: { commodity: 'Carga geral', packages: 1, kg: 0, cbm: 0, units: 0, unitType: "40' HC", ...cargo }, charges: suggestCharges(modal),
      createdAt: D(created), validUntil: D(valid), transit: { FCL: 18, LCL: 24, AEREO: 3, RODO: 5 }[modal], freeDays: 14, terms: c.terms, notes: '', ...extra,
    }
    quotes.push(q)
    note(q.id, q.createdAt, 'Cotação criada', c.owner)
    if (status !== 'rascunho') note(q.id, D(created + 1), 'Cotação enviada ao cliente', c.owner)
    return q
  }
  const open = (q: Quote, day: number, status: ProcessStatus, patch: Partial<Process>, docsLeft: string[] = []) => {
    const c = clients.find((x) => x.id === q.clientId)!
    const id = `PR-${yy}-0${pn++}`
    const r = buildFromQuote(q, { processId: id, nextId: (k) => `${k}-0${k === 'AR' ? ar++ : ap++}`, fx, now: D(day), client: c, suppliers, owner: c.owner })
    const p: Process = { ...r.process, status, ...patch }
    p.docs = docsFor(p).filter((d) => statusIndex(d.stage) <= statusIndex(status) + (docsLeft.length ? 1 : 0) && !docsLeft.includes(d.key)).map((d) => ({ key: d.key, receivedAt: D(Math.min(-1, day + 4)) }))
    q.processId = id; q.status = 'aprovada'
    note(q.id, D(day), `Aprovada pelo cliente. Gerou o processo ${id}`, c.owner)
    note(id, D(day), `Processo aberto a partir da ${q.id}`, c.owner)
    processes.push(p); entries.push(...r.entries)
    return { p, es: r.entries }
  }
  const pay = (e: Entry, day: number, part = 1) => {
    e.approved = true
    e.payments.push({ id: `b${ln++}`, date: D(day), amount: round2(e.amount * part), account: e.currency === 'BRL' ? 'Conta BRL' : 'Conta operacional USD', fx: fx[e.currency] })
  }
  const box = (n: string, freeUntil?: number, returned = false) => ({ number: `TMFU ${n}`, type: "40' HC", freeUntil: freeUntil === undefined ? undefined : D(freeUntil), returned })

  // Processos em cada etapa
  const q1 = quote('c6', 'AEREO', 'Miami Airport, US (MIA)', 'Santiago Airport, CL (SCL)', { commodity: 'Equipamento médico', packages: 6, kg: 840, cbm: 4.2 }, 'enviada', -52, -38, 22)
  const r1 = open(q1, -48, 'encerrado', { vessel: 'SB 512', booking: 'SB-77120', master: '999-4410 2231', house: '2M-H 0131', etd: D(-44), eta: D(-43), arrivedAt: D(-43) })
  r1.es.forEach((e) => pay(e, -20))
  const q2 = quote('c4', 'RODO', 'São Paulo, BR', 'Assunção, PY (PYASU)', { commodity: 'Autopeças', packages: 22, kg: 18400, cbm: 62, units: 1, unitType: 'Carreta sider' }, 'enviada', -30, -15, 16)
  const r2 = open(q2, -27, 'entregue', { vessel: 'EXM 2M26', booking: 'RS-3391', master: 'CRT 2026-118', house: '', etd: D(-20), eta: D(-15), arrivedAt: D(-15) })
  r2.es.forEach((e) => { if (e.kind === 'pagar') pay(e, e.currency === 'BRL' ? -6 : -1) })
  const q3 = quote('c5', 'FCL', 'Xangai, CN (CNSHA)', 'Montevidéu, UY (UYMVD)', { commodity: 'Peças industriais', packages: 40, kg: 21300, cbm: 58, units: 1 }, 'enviada', -58, -40, 15)
  const r3 = open(q3, -54, 'destino', { vessel: 'Aurora Star / 114E', booking: 'ABL-55201', master: 'ABLU5520118', house: '2MHBL0133', etd: D(-46), eta: D(-16), arrivedAt: D(-16), containers: [box('418220-3', -2)] })
  pay(r3.es[0], -12, 0.5); pay(r3.es[1], -9); r3.es[2].approved = true
  const q4 = quote('c3', 'FCL', 'Hamburgo, DE (DEHAM)', 'San Antonio, CL (CLSAI)', { commodity: 'Máquinas de embalagem', packages: 12, kg: 34100, cbm: 118, units: 2 }, 'enviada', -47, -33, 17)
  const r4 = open(q4, -42, 'destino', { vessel: 'Nordic Crest / 208W', booking: 'ABL-55310', master: 'ABLU5531077', house: '2MHBL0134', etd: D(-35), eta: D(-11), arrivedAt: D(-11), containers: [box('552014-8', 3), box('552090-1', 3)] })
  pay(r4.es[1], -4); r4.es[2].approved = true; r4.es[2].due = D(2); r4.es[0].due = D(-5)
  const q5 = quote('c2', 'LCL', 'Miami, US (USMIA)', 'Buenos Aires, AR (ARBUE)', { commodity: 'Insumos alimentícios', packages: 9, kg: 4100, cbm: 11.4 }, 'enviada', -34, -20, 24)
  const r5 = open(q5, -30, 'embarcado', { vessel: 'Caribe Wind / 031S', booking: 'OS-20418', master: 'OSCU2041890', house: '2MHBL0135', etd: D(-25), eta: D(-1) })
  pay(r5.es[0], -1); r5.es[1].approved = true; r5.es[1].due = now
  const q6 = quote('c1', 'AEREO', 'Miami Airport, US (MIA)', 'Guarulhos, BR (GRU)', { commodity: 'Ferragens para móveis', packages: 14, kg: 1260, cbm: 6.1 }, 'enviada', -12, 3, 20)
  const r6 = open(q6, -8, 'embarcado', { vessel: 'SB 804', booking: 'SB-80455', master: '999-4482 7710', house: '2M-H 0136', etd: D(-1), eta: D(1) })
  r6.es[1].approved = true; r6.es[1].due = D(5)
  const q7 = quote('c7', 'FCL', 'Port Everglades, US (USPEF)', 'Navegantes, BR (BRNVT)', { commodity: 'Implementos agrícolas', packages: 18, kg: 23800, cbm: 61, units: 1 }, 'enviada', -14, 1, 18)
  open(q7, -9, 'booking', { vessel: 'Atlantic Dawn / 442S', booking: 'ABL-55874', etd: D(1), eta: D(19), containers: [box('')].map((c) => ({ ...c, number: '' })) }, ['aes', 'vgm'])
  const q8 = quote('c1', 'FCL', 'Miami, US (USMIA)', 'Santos, BR (BRSSZ)', { commodity: 'Painéis de MDF', packages: 30, kg: 47200, cbm: 126, units: 2 }, 'enviada', -5, 10, 19)
  open(q8, -1, 'abertura', {}, ['packing', 'aes', 'vgm', 'invoice'])

  // Cotações em andamento
  const q9 = quote('c3', 'AEREO', 'Miami Airport, US (MIA)', 'Santiago Airport, CL (SCL)', { commodity: 'Sensores industriais', packages: 4, kg: 320, cbm: 2.6 }, 'enviada', -4, 4, 21)
  const q10 = quote('c2', 'FCL', 'Houston, US (USHOU)', 'Buenos Aires, AR (ARBUE)', { commodity: 'Resina plástica', packages: 40, kg: 50400, cbm: 130, units: 2 }, 'enviada', -20, -3, 14)
  const q11 = quote('c7', 'LCL', 'Miami, US (USMIA)', 'Paranaguá, BR (BRPNG)', { commodity: 'Peças de irrigação', packages: 7, kg: 2900, cbm: 8.8 }, 'enviada', -2, 13, 22)
  const q12 = quote('c4', 'FCL', 'Miami, US (USMIA)', 'Assunção, PY (PYASU)', { commodity: 'Eletrodomésticos', packages: 120, kg: 16800, cbm: 64, units: 1 }, 'recusada', -40, -25, 25, { refusedReason: 'Preço' })
  quote('c6', 'AEREO', 'Miami Airport, US (MIA)', 'Ezeiza, AR (EZE)', { commodity: 'Kits de diagnóstico', packages: 3, kg: 210, cbm: 1.4 }, 'rascunho', 0, 15, 20)

  // Funil
  let dn = 1
  const deal = (title: string, clientId: string, stage: Stage, value: number, expected: number, moved: number, q?: Quote, extra: Partial<Deal> = {}) => {
    const d: Deal = { id: `d${dn++}`, title, clientId, stage, value: q ? Math.round(priceQuote(q, fx).sale) : value, expected: D(expected), movedAt: D(moved), owner: clients.find((c) => c.id === clientId)!.owner, ...extra }
    if (q) q.dealId = d.id
    note(d.id, d.movedAt, 'Oportunidade atualizada', d.owner)
    return d
  }
  const deals: Deal[] = [
    deal('Importação de componentes eletrônicos', 'c8', 'novo', 6800, 35, -2), deal('Exportação de vinhos para Miami', 'c9', 'novo', 11200, 45, -6),
    deal('Contrato aéreo semanal', 'c6', 'qualificacao', 18500, 28, -9), deal('Consolidado mensal de peças', 'c5', 'qualificacao', 7400, 20, -19),
    deal('Sensores Miami x Santiago', 'c3', 'cotacao', 0, 6, -3, q9), deal('Irrigação Miami x Paranaguá', 'c7', 'cotacao', 0, 12, -1, q11),
    deal('Resina Houston x Buenos Aires', 'c2', 'negociacao', 0, -2, -16, q10), deal('Projeto de carga pesada', 'c3', 'negociacao', 24600, 15, -5),
    deal('MDF Miami x Santos', 'c1', 'ganho', 0, 0, 0, q8), deal('Implementos para Navegantes', 'c7', 'ganho', 0, -9, -9, q7), deal('Ferragens aéreo GRU', 'c1', 'ganho', 0, -8, -8, q6),
    deal('Insumos LCL Buenos Aires', 'c2', 'ganho', 0, -30, -30, q5), deal('Embaladoras Hamburgo', 'c3', 'ganho', 0, -42, -42, q4),
    deal('Eletrodomésticos Assunção', 'c4', 'perdido', 0, -24, -24, q12, { lostReason: 'Preço' }), deal('Carga projeto Uruguai', 'c5', 'perdido', 9300, -10, -11, undefined, { lostReason: 'Fechou com concorrente' }),
  ]
  let an = 1
  const act = (type: ActivityType, title: string, clientId: string, due: number, dealId?: string, time?: string, done?: number) =>
    ({ id: `a${an++}`, type, title, clientId, dealId, due: D(due), time, owner: clients.find((c) => c.id === clientId)!.owner, doneAt: done === undefined ? undefined : D(done) })
  const activities = [
    act('ligacao', 'Retomar proposta vencida', 'c2', -2, 'd7', '10:00'), act('email', 'Enviar apresentação da 2M', 'c9', -1, 'd2'),
    act('whatsapp', 'Confirmar recebimento da cotação', 'c3', 0, 'd5', '11:30'), act('ligacao', 'Cobrar AES e VGM do embarque', 'c7', 0, undefined, '15:00'),
    act('reuniao', 'Apresentar plano aéreo semanal', 'c6', 2, 'd3', '14:00'), act('tarefa', 'Levantar medidas da carga', 'c3', 4, 'd8'),
    act('ligacao', 'Acompanhar decisão da cotação', 'c7', 5, 'd6', '09:30'), act('visita', 'Visita ao armazém do cliente', 'c1', 16),
    act('whatsapp', 'Primeiro contato', 'c8', -2, 'd1', undefined, -2), act('reuniao', 'Alinhamento de documentos', 'c1', -5, undefined, '16:00', -5),
  ]

  // Despesas do escritório e histórico de 6 meses
  const misc = (kind: Entry['kind'], desc: string, partyId: string, category: string, amount: number, due: number, paidOn?: number, approved = true, currency: Currency = 'USD', processId?: string) => {
    const e: Entry = { id: kind === 'pagar' ? `AP-0${ap++}` : `AR-0${ar++}`, kind, desc, partyId, category, doc: '', currency, amount, issue: D(due - 20), due: D(due), approved, payments: [], processId }
    if (paidOn !== undefined) pay(e, paidOn)
    entries.push(e)
    return e
  }
  const sales = [15800, 16400, 19800, 15100, 22600, 20900, 19400], freights = [9100, 9700, 12300, 9900, 13800, 12100]
  sales.forEach((v, i) => {
    const back = -(30 * (6 - i)) - 4
    misc('receber', 'Fretes do período', `c${(i % 7) + 1}`, 'Frete e serviços', v, back, back)
    if (i === 6) return
    misc('receber', 'Comissão de agente', `c${((i + 3) % 7) + 1}`, 'Comissão de agente', 900 + i * 130, back + 6, back + 6)
    misc('pagar', 'Fretes internacionais do período', 's1', 'Frete internacional', freights[i], back + 3, back + 3)
    misc('pagar', 'Folha de pagamento', 's10', 'Salários', 3800, back + 8, back + 8)
    misc('pagar', 'Aluguel do escritório', 's8', 'Aluguel e escritório', 1450, back + 5, back + 5)
  })
  misc('pagar', 'Folha de pagamento', 's10', 'Salários', 3800, -1, -1)
  misc('pagar', 'Aluguel do escritório', 's8', 'Aluguel e escritório', 1450, 0, undefined)
  misc('pagar', 'Assinatura de sistemas', 's9', 'Sistemas', 240, 6, undefined, false)
  misc('pagar', 'Agenciamento Hamburgo', 's7', 'Taxas de origem', 680, 9, undefined, false, 'EUR', r4.p.id)
  misc('receber', 'Comissão de agente', 'c5', 'Comissão de agente', 5200, 3, undefined, true, 'BRL')
  misc('receber', 'Comissão de agente', 'c6', 'Comissão de agente', 780, 0, 0)

  for (const e of entries) for (const p of e.payments) note(e.id, p.date, e.kind === 'pagar' ? 'Pagamento registrado' : 'Recebimento registrado')
  return { clients, suppliers, deals, activities, quotes, processes, entries, log, fx, seq: 900 }
}
