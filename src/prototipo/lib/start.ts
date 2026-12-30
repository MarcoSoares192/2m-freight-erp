import { closeAll, go } from './nav'
import { newQuote } from './store'
export const startQuote = (from?: { clientId?: string; dealId?: string }) => { closeAll(); go(newQuote(from)) }
