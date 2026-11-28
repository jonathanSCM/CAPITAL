import { createContext, useContext, useEffect, useReducer, type ReactNode } from 'react'
import { ACCOUNTS, customers, seedInvoices, seedMovements, type AuditEntry, type BankRequest, type Invoice, type Movement, type Proposal } from './data'
import { applyProposal, extractFromReply, reconcileAll } from './engine'

export interface State {
  movements: Movement[]; invoices: Invoice[]; requests: BankRequest[]; audit: AuditEntry[]
  advances: { customerId: string; amount: number; currency: string; movementId: string }[]
  sapSeq: number; processed: boolean; user: string
}

type Action =
  | { type: 'reset' }
  | { type: 'run' }
  | { type: 'import'; movements: Movement[]; source: string }
  | { type: 'sendRequest'; movementId: string; to: string; subject: string; body: string }
  | { type: 'receiveReply'; requestId: string; reply: string }
  | { type: 'processReply'; requestId: string }
  | { type: 'approve'; movementId: string; note?: string }
  | { type: 'reject'; movementId: string; reason: string }
  | { type: 'resolveAmbiguous'; movementId: string; invoiceId: string }
  | { type: 'resolveFx'; movementId: string; invoiceId: string; fxDiff: number }
  | { type: 'assignCustomer'; movementId: string; customerId: string }
  | { type: 'dismiss'; movementId: string; resolution: string }
  | { type: 'reverse'; movementId: string; reason: string }

const KEY = 'cfh-demo-v1'
const now = () => new Date().toISOString()
let seq = 0
const uid = () => `${Date.now().toString(36)}${(seq++).toString(36)}`

const initial = (): State => ({
  movements: seedMovements(), invoices: seedInvoices(), requests: [], advances: [], sapSeq: 1400002310, processed: false, user: 'M. Quispe (Tesorería)',
  audit: [{ id: uid(), ts: now(), user: 'Sistema', actor: 'Sistema', action: 'Importación de extractos', detail: `13 movimientos importados desde ${ACCOUNTS['BCP-PEN']}, ${ACCOUNTS['BCP-USD']} y ${ACCOUNTS['BN-PEN']}` }],
})

function log(s: State, actor: AuditEntry['actor'], action: string, detail: string, ref?: string): AuditEntry[] {
  return [{ id: uid(), ts: now(), user: actor === 'Usuario' ? s.user : actor, actor, action, detail, ref }, ...s.audit]
}

function recompute(s: State): State {
  return { ...s, movements: reconcileAll(s.movements, s.invoices, customers) }
}

function post(s: State, m: Movement, p: Proposal, actionNote: string): State {
  const doc = String(s.sapSeq + 1)
  let invoices = applyProposal(p, s.invoices)
  const movements = s.movements.map((x) => (x.id === m.id ? { ...x, proposal: p, status: 'compensado' as const, sapDoc: doc, exception: undefined, customerId: p.customerId } : x))
  const advances = p.advance > 0 ? [...s.advances, { customerId: p.customerId, amount: p.advance, currency: m.currency, movementId: m.id }] : s.advances
  let audit = log(s, 'Usuario', 'Compensación autorizada', `${m.id} · ${p.allocations.map((a) => a.invoiceId).join(', ')}${actionNote ? ' · ' + actionNote : ''}`, m.id)
  audit = log({ ...s, audit }, 'SAP', 'Documento contabilizado', `Doc. ${doc} (clase DZ) · ${p.kind === 'detraccion' ? 'Detracción conciliada' : 'Compensación F-28'}${p.advance ? ` · Anticipo ${p.advance}` : ''}`, m.id)
  return recompute({ ...s, invoices, movements, advances, audit, sapSeq: s.sapSeq + 1 })
}

function reducer(s: State, a: Action): State {
  const find = (id: string) => s.movements.find((m) => m.id === id)!
  switch (a.type) {
    case 'reset': return initial()
    case 'run': {
      const next = recompute({ ...s, processed: true })
      const c = (st: string) => next.movements.filter((m) => m.status === st).length
      return { ...next, audit: log(s, 'Reglas', 'Conciliación ejecutada', `${next.movements.length} movimientos · ${c('propuesta')} propuestas · ${c('excepcion')} excepciones · ${c('sin_ordenante')} sin ordenante`) }
    }
    case 'import': {
      const ids = new Set(s.movements.map((m) => m.id))
      const fresh = a.movements.filter((m) => !ids.has(m.id))
      const next = recompute({ ...s, movements: [...s.movements, ...fresh] })
      return { ...next, audit: log(s, 'Sistema', 'Importación de extracto', `${fresh.length} movimientos desde ${a.source}`) }
    }
    case 'sendRequest': {
      const req: BankRequest = { id: `SOL-${String(s.requests.length + 1).padStart(4, '0')}`, movementId: a.movementId, to: a.to, subject: a.subject, body: a.body, sentAt: now(), status: 'enviado' }
      return { ...s, requests: [req, ...s.requests], movements: s.movements.map((m) => (m.id === a.movementId ? { ...m, status: 'consulta_banco' } : m)), audit: log(s, 'IA', 'Solicitud enviada al banco', `${req.id} · ${a.movementId} → ${a.to}`, a.movementId) }
    }
    case 'receiveReply': {
      const ex = extractFromReply(a.reply)
      const req = s.requests.find((r) => r.id === a.requestId)!
      return { ...s, requests: s.requests.map((r) => (r.id === a.requestId ? { ...r, status: 'respondido', reply: a.reply, extracted: ex } : r)), audit: log(s, 'IA', 'Respuesta del banco interpretada', `${req.id} · ordenante: ${ex.payer ?? '—'} · RUC: ${ex.ruc ?? '—'} · confianza ${Math.round(ex.confidence * 100)}%`, req.movementId) }
    }
    case 'processReply': {
      const req = s.requests.find((r) => r.id === a.requestId)!
      const ex = req.extracted!
      const movements = s.movements.map((m) => (m.id === req.movementId ? { ...m, status: 'nuevo' as const, payer: ex.payer ?? '', description: `${m.description} · RUC ${ex.ruc ?? ''}`, identifiedBy: 'banco' as const } : m))
      const next = recompute({ ...s, movements, requests: s.requests.map((r) => (r.id === a.requestId ? { ...r, status: 'procesado' } : r)) })
      const m = next.movements.find((x) => x.id === req.movementId)!
      return { ...next, audit: log(s, 'Reglas', 'Movimiento reprocesado', `${m.id} → ${m.status === 'propuesta' ? 'propuesta de compensación' : 'excepción: ' + m.exception?.message}`, m.id) }
    }
    case 'approve': {
      const m = find(a.movementId)
      return m.proposal ? post(s, m, m.proposal, a.note ?? '') : s
    }
    case 'reject': {
      const m = find(a.movementId)
      return { ...s, movements: s.movements.map((x) => (x.id === m.id ? { ...x, status: 'excepcion', proposal: undefined, exception: { kind: 'cliente_no_identificado', message: `Propuesta rechazada: ${a.reason}` } } : x)), audit: log(s, 'Usuario', 'Propuesta rechazada', `${m.id} · ${a.reason}`, m.id) }
    }
    case 'resolveAmbiguous': {
      const m = find(a.movementId)
      const p: Proposal = { kind: 'exacto', customerId: m.customerId!, allocations: [{ invoiceId: a.invoiceId, amount: m.amount }], advance: 0, pending: 0, confidence: 1, reasons: ['Selección manual del responsable'] }
      return post(s, m, p, `Ambigüedad resuelta manualmente → ${a.invoiceId}`)
    }
    case 'resolveFx': {
      const m = find(a.movementId)
      const inv = s.invoices.find((i) => i.id === a.invoiceId)!
      const p: Proposal = { kind: 'exacto', customerId: m.customerId!, allocations: [{ invoiceId: inv.id, amount: inv.balance }], advance: 0, pending: 0, confidence: 1, reasons: [`Conversión validada · dif. de cambio ${a.fxDiff}`] }
      return post(s, m, p, `Pago en ${m.currency} aplicado a factura en ${inv.currency}; dif. de cambio ${a.fxDiff}`)
    }
    case 'assignCustomer': {
      const c = customers.find((x) => x.id === a.customerId)!
      const movements = s.movements.map((m) => (m.id === a.movementId ? { ...m, status: 'nuevo' as const, payer: c.name, identifiedBy: 'manual' as const } : m))
      return { ...recompute({ ...s, movements }), audit: log(s, 'Usuario', 'Cliente asignado manualmente', `${a.movementId} → ${c.name}`, a.movementId) }
    }
    case 'dismiss': {
      return { ...s, movements: s.movements.map((m) => (m.id === a.movementId ? { ...m, status: 'compensado', resolution: a.resolution, sapDoc: undefined } : m)), audit: log(s, 'Usuario', 'Excepción cerrada', `${a.movementId} · ${a.resolution}`, a.movementId) }
    }
    case 'reverse': {
      const m = find(a.movementId)
      let invoices = s.invoices
      if (m.proposal && m.sapDoc) invoices = applyProposal(m.proposal, s.invoices, -1)
      const advances = s.advances.filter((x) => x.movementId !== m.id)
      const movements = s.movements.map((x) => (x.id === m.id ? { ...x, status: 'nuevo' as const, sapDoc: undefined, resolution: undefined, proposal: undefined } : x))
      let audit = log(s, 'Usuario', 'Reversión solicitada', `${m.id} · ${a.reason}`, m.id)
      if (m.sapDoc) audit = log({ ...s, audit }, 'SAP', 'Documento anulado', `Doc. ${m.sapDoc} anulado (FBRA) · partidas reabiertas`, m.id)
      return recompute({ ...s, invoices, advances, movements, audit })
    }
  }
}

const Ctx = createContext<{ s: State; d: React.Dispatch<Action> } | null>(null)

export function StoreProvider({ children }: { children: ReactNode }) {
  const [s, d] = useReducer(reducer, undefined, () => {
    try { const raw = localStorage.getItem(KEY); if (raw) return JSON.parse(raw) as State } catch { /* noop */ }
    return initial()
  })
  useEffect(() => { localStorage.setItem(KEY, JSON.stringify(s)) }, [s])
  return <Ctx.Provider value={{ s, d }}>{children}</Ctx.Provider>
}

export const useStore = () => useContext(Ctx)!
