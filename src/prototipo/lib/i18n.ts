export type Lang = 'pt' | 'en'
/** Dicionário central. A interface usa `pt`; os documentos do cliente usam o idioma escolhido na emissão. */
const pt = {
  'nav.dashboard': 'Dashboard', 'nav.crm': 'CRM', 'nav.quotes': 'Cotações', 'nav.processes': 'Processos', 'nav.finance': 'Financeiro', 'nav.registry': 'Cadastros',
  'top.newQuote': 'Nova cotação', 'top.newEntry': 'Nova conta', 'top.search': 'Buscar cliente, cotação, processo, BL/AWB, container ou fatura',
  'doc.quote': 'Cotação de frete', 'doc.to': 'Para', 'doc.date': 'Data', 'doc.valid': 'Válida até', 'doc.route': 'Rota', 'doc.modal': 'Modal', 'doc.incoterm': 'Incoterm',
  'doc.cargo': 'Carga', 'doc.weight': 'Peso bruto', 'doc.volume': 'Cubagem', 'doc.units': 'Equipamento', 'doc.item': 'Descrição', 'doc.amount': 'Valor', 'doc.total': 'Total',
  'doc.transit': 'Transit time estimado', 'doc.free': 'Free time no destino', 'doc.terms': 'Pagamento', 'doc.days': 'dias', 'doc.termsText': 'dias após a emissão da fatura', 'doc.notes': 'Observações',
  'doc.hello': 'Olá', 'doc.intro': 'segue a cotação', 'modal.FCL': 'Marítimo FCL', 'modal.LCL': 'Marítimo LCL', 'modal.AEREO': 'Aéreo', 'modal.RODO': 'Rodoviário',
}
export type Key = keyof typeof pt
const en: Record<Key, string> = {
  'nav.dashboard': 'Dashboard', 'nav.crm': 'CRM', 'nav.quotes': 'Quotes', 'nav.processes': 'Shipments', 'nav.finance': 'Finance', 'nav.registry': 'Master data',
  'top.newQuote': 'New quote', 'top.newEntry': 'New entry', 'top.search': 'Search client, quote, shipment, BL/AWB, container or invoice',
  'doc.quote': 'Freight quotation', 'doc.to': 'To', 'doc.date': 'Date', 'doc.valid': 'Valid until', 'doc.route': 'Route', 'doc.modal': 'Mode', 'doc.incoterm': 'Incoterm',
  'doc.cargo': 'Cargo', 'doc.weight': 'Gross weight', 'doc.volume': 'Volume', 'doc.units': 'Equipment', 'doc.item': 'Description', 'doc.amount': 'Amount', 'doc.total': 'Total',
  'doc.transit': 'Estimated transit time', 'doc.free': 'Free time at destination', 'doc.terms': 'Payment', 'doc.days': 'days', 'doc.termsText': 'days from invoice date', 'doc.notes': 'Remarks',
  'doc.hello': 'Hello', 'doc.intro': 'please find our quotation', 'modal.FCL': 'Ocean FCL', 'modal.LCL': 'Ocean LCL', 'modal.AEREO': 'Air freight', 'modal.RODO': 'Road freight',
}
export const t = (k: Key, lang: Lang = 'pt') => (lang === 'en' ? en : pt)[k]
/** Descrições padrão de itens em inglês; textos digitados à mão saem como foram escritos. */
const CHARGES_EN: Record<string, string> = {
  'Frete marítimo': 'Ocean freight', 'THC origem': 'Origin THC', 'Coleta e transporte interno': 'Pick-up and inland haulage', 'Emissão de documentos': 'Documentation fee',
  'Frete marítimo LCL': 'LCL ocean freight', 'CFS e manuseio origem': 'Origin CFS and handling', 'Frete aéreo': 'Air freight', 'Sobretaxa de combustível': 'Fuel surcharge',
  'Manuseio no aeroporto': 'Airport handling', 'Frete rodoviário': 'Road freight', 'Despacho na fronteira': 'Border clearance',
}
export const chargeName = (d: string, lang: Lang) => (lang === 'en' ? CHARGES_EN[d] ?? d : d)
