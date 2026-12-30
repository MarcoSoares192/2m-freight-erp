import type { Charge, Modal } from './types'

/** Tarifas de EXEMPLO que pré-preenchem a cotação. No sistema final virão do cadastro de tarifas. */
const T: Record<Modal, Omit<Charge, 'id'>[]> = {
  FCL: [
    { desc: 'Frete marítimo', group: 'frete', supplierId: 's1', basis: 'container', currency: 'USD', cost: 2150 },
    { desc: 'THC origem', group: 'origem', supplierId: 's1', basis: 'container', currency: 'USD', cost: 320 },
    { desc: 'Coleta e transporte interno', group: 'origem', supplierId: 's4', basis: 'container', currency: 'USD', cost: 480 },
    { desc: 'Emissão de documentos', group: 'outros', supplierId: '', basis: 'embarque', currency: 'USD', cost: 0, fixedSale: 85 },
  ],
  LCL: [
    { desc: 'Frete marítimo LCL', group: 'frete', supplierId: 's3', basis: 'wm', currency: 'USD', cost: 68 },
    { desc: 'CFS e manuseio origem', group: 'origem', supplierId: 's3', basis: 'wm', currency: 'USD', cost: 14 },
    { desc: 'Emissão de documentos', group: 'outros', supplierId: '', basis: 'embarque', currency: 'USD', cost: 0, fixedSale: 75 },
  ],
  AEREO: [
    { desc: 'Frete aéreo', group: 'frete', supplierId: 's2', basis: 'kgtax', currency: 'USD', cost: 2.85 },
    { desc: 'Sobretaxa de combustível', group: 'frete', supplierId: 's2', basis: 'kgtax', currency: 'USD', cost: 0.6 },
    { desc: 'Manuseio no aeroporto', group: 'origem', supplierId: 's4', basis: 'embarque', currency: 'USD', cost: 120 },
    { desc: 'Emissão de documentos', group: 'outros', supplierId: '', basis: 'embarque', currency: 'USD', cost: 0, fixedSale: 65 },
  ],
  RODO: [
    { desc: 'Frete rodoviário', group: 'frete', supplierId: 's5', basis: 'veiculo', currency: 'BRL', cost: 14800 },
    { desc: 'Despacho na fronteira', group: 'destino', supplierId: 's6', basis: 'embarque', currency: 'USD', cost: 290 },
    { desc: 'Emissão de documentos', group: 'outros', supplierId: '', basis: 'embarque', currency: 'USD', cost: 0, fixedSale: 60 },
  ],
}
let n = 0
export const chargeId = () => `l${Date.now().toString(36)}${n++}`
export const suggestCharges = (m: Modal): Charge[] => T[m].map((c) => ({ ...c, id: chargeId() }))
