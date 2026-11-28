import { FX, OWN_COMPANY, type Customer, type Invoice, type Movement, type Proposal } from './data'

// ---------- Normalización e identificación (capa "IA": interpreta texto) ----------
const LEGAL = /\b(S\.?A\.?C\.?|S\.?A\.?A\.?|S\.?A\.?|S\.?R\.?L\.?|E\.?I\.?R\.?L\.?|S\.?\s?CIVIL|SAC|SA|SRL|EIRL)\b/g
export const normalize = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase()
    .replace(/[.,]/g, ' ').replace(/\s+/g, ' ').replace(LEGAL, ' ').replace(/\s+/g, ' ').trim()

const tokens = (s: string) => new Set(normalize(s).split(' ').filter((t) => t.length > 1))
const jaccard = (a: Set<string>, b: Set<string>) => {
  const inter = [...a].filter((x) => b.has(x)).length
  return inter / (new Set([...a, ...b]).size || 1)
}

export function identifyCustomer(payer: string, description: string, customers: Customer[]): { customer?: Customer; score: number; via: string } {
  const ruc = (payer + ' ' + description).match(/\b(10|20)\d{9}\b/)?.[0]
  if (ruc) {
    const c = customers.find((x) => x.ruc === ruc)
    if (c) return { customer: c, score: 0.99, via: `RUC ${ruc}` }
  }
  if (!payer.trim()) return { score: 0, via: 'sin ordenante' }
  const p = normalize(payer)
  let best: { customer?: Customer; score: number; via: string } = { score: 0, via: '' }
  for (const c of customers) {
    for (const name of [c.name, ...c.aliases]) {
      const n = normalize(name)
      let s = 0
      if (n === p) s = name === c.name ? 0.98 : 0.95
      else s = 0.4 + 0.5 * jaccard(tokens(name), tokens(payer))
      if (s > best.score) best = { customer: c, score: s, via: name === c.name ? 'razón social' : `alias "${name}"` }
    }
  }
  return best.score >= 0.7 ? best : { score: best.score, via: 'sin coincidencia suficiente' }
}

// Extrae datos del correo de respuesta del banco
export function extractFromReply(text: string) {
  const payer = text.match(/ordenante(?:\s+registrado)?(?:\s+es)?\s*[:-]?\s*([A-ZÁÉÍÓÚÑ0-9&.\s]+?(?:S\.?A\.?C\.?|S\.?A\.?|S\.?R\.?L\.?|E\.?I\.?R\.?L\.?))/i)?.[1]?.trim()
  const ruc = text.match(/\b(10|20)\d{9}\b/)?.[0]
  const operation = text.match(/(?:operaci[oó]n|N°\s*Operaci[oó]n)\s*[:#]?\s*(\d{6,})/i)?.[1]
  const confidence = (payer ? 0.45 : 0) + (ruc ? 0.4 : 0) + (operation ? 0.14 : 0)
  return { payer, ruc, operation, confidence: +confidence.toFixed(2) }
}

// ---------- Motor de reglas financieras (verifica, no adivina) ----------
const eq = (a: number, b: number) => Math.abs(a - b) < 0.01
const r2 = (n: number) => Math.round(n * 100) / 100

export function reconcile(m: Movement, all: Movement[], invoices: Invoice[], customers: Customer[]): Movement {
  if (m.status === 'compensado' || m.status === 'consulta_banco') return m
  const base: Movement = { ...m, proposal: undefined, exception: undefined }

  // 1. Duplicados
  const dup = all.find((o) => o.id !== m.id && o.operation === m.operation && o.bank === m.bank && eq(o.amount, m.amount) && o.date <= m.date && o.id < m.id)
  if (dup) return { ...base, status: 'excepcion', exception: { kind: 'duplicado', message: `Misma operación ${m.operation} e importe que ${dup.id}. Se bloquea para impedir un registro duplicado.` } }

  // 2. Autodetracción
  if (normalize(m.payer).includes(OWN_COMPANY)) return { ...base, status: 'excepcion', exception: { kind: 'autodetraccion', message: 'El depositante es la propia empresa (autodetracción). Requiere tratamiento contable específico.' } }

  // 3. Identificación del cliente
  const id = identifyCustomer(m.payer, m.description, customers)
  if (!id.customer) {
    if (!m.payer.trim()) return { ...base, status: 'sin_ordenante' }
    return { ...base, status: 'excepcion', exception: { kind: 'cliente_no_identificado', message: `"${m.payer}" no corresponde a ningún cliente con partidas abiertas (${id.via}).` } }
  }
  const c = id.customer
  const reasons = [`Cliente identificado por ${id.via} (${Math.round(id.score * 100)}%)`]
  const open = invoices.filter((i) => i.customerId === c.id).sort((a, b) => a.dueDate.localeCompare(b.dueDate))
  const withCustomer = { ...base, customerId: c.id }

  // 4. Detracciones (cuenta BN)
  if (m.bank === 'BN') {
    const d = open.find((i) => !i.detraccionPaid && eq(i.detraccion, m.amount))
    if (d) return { ...withCustomer, status: 'propuesta', proposal: { kind: 'detraccion', customerId: c.id, allocations: [{ invoiceId: d.id, amount: m.amount }], advance: 0, pending: 0, confidence: r2(id.score * 0.98), reasons: [...reasons, `Depósito coincide con la detracción (12%) de ${d.id}`, 'Cuenta de detracciones Banco de la Nación'] } }
    return { ...withCustomer, status: 'excepcion', exception: { kind: 'sin_partidas', message: 'Depósito de detracción sin factura pendiente que coincida.' } }
  }

  const due = open.filter((i) => i.balance > 0.005)
  const sameCur = due.filter((i) => i.currency === m.currency)
  if (!sameCur.length) {
    const other = due.filter((i) => i.currency !== m.currency)
    if (other.length) {
      const conv = other.find((i) => eq(m.currency === 'PEN' ? i.balance * FX : i.balance / FX, m.amount))
      return { ...withCustomer, status: 'excepcion', exception: { kind: 'moneda', message: `Pago en ${m.currency} contra factura(s) en ${other[0].currency}. ${conv ? `Equivale a ${conv.id} al T.C. ${FX}. Validar fecha de conversión y diferencia de cambio.` : 'Sin equivalencia exacta.'}`, candidates: other.map((i) => i.id) } }
    }
    return { ...withCustomer, status: 'excepcion', exception: { kind: 'sin_partidas', message: `${c.name} no tiene partidas abiertas en SAP.` } }
  }

  // 5. Pago exacto
  const exact = sameCur.filter((i) => eq(i.balance, m.amount))
  if (exact.length > 1) return { ...withCustomer, status: 'excepcion', exception: { kind: 'ambigua', message: `${exact.length} facturas con el mismo importe. El sistema no decide automáticamente: seleccione cuál compensar.`, candidates: exact.map((i) => i.id) } }
  if (exact.length === 1) return { ...withCustomer, status: 'propuesta', proposal: { kind: 'exacto', customerId: c.id, allocations: [{ invoiceId: exact[0].id, amount: m.amount }], advance: 0, pending: 0, confidence: r2(id.score), reasons: [...reasons, `Importe exacto con ${exact[0].id}`, 'Moneda validada'] } }

  // 6. Combinación de facturas (hasta 3)
  const n = Math.min(sameCur.length, 8)
  for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) {
    if (eq(sameCur[a].balance + sameCur[b].balance, m.amount)) return multi([sameCur[a], sameCur[b]])
    for (let d = b + 1; d < n; d++) if (eq(sameCur[a].balance + sameCur[b].balance + sameCur[d].balance, m.amount)) return multi([sameCur[a], sameCur[b], sameCur[d]])
  }
  function multi(list: Invoice[]): Movement {
    return { ...withCustomer, status: 'propuesta', proposal: { kind: 'multiple', customerId: c.id, allocations: list.map((i) => ({ invoiceId: i.id, amount: i.balance })), advance: 0, pending: 0, confidence: r2(id.score * 0.95), reasons: [...reasons, `Suma exacta de ${list.length} facturas`] } }
  }

  // 7. Excedente o pago parcial (FIFO por vencimiento, solo facturas vencidas o del período)
  const current = sameCur.filter((i) => i.dueDate <= '2026-11-30')
  const pool = current.length ? current : sameCur.slice(0, 1)
  const totalDue = pool.reduce((s, i) => s + i.balance, 0)
  if (m.amount > totalDue) {
    return { ...withCustomer, status: 'propuesta', proposal: { kind: 'excedente', customerId: c.id, allocations: pool.map((i) => ({ invoiceId: i.id, amount: i.balance })), advance: r2(m.amount - totalDue), pending: 0, confidence: r2(id.score * 0.85), reasons: [...reasons, `Pago supera la deuda vencida en ${r2(m.amount - totalDue)}`, 'Excedente se registra como anticipo del cliente'] } }
  }
  let left = m.amount
  const allocations = []
  for (const i of pool) { if (left <= 0) break; const amt = r2(Math.min(left, i.balance)); allocations.push({ invoiceId: i.id, amount: amt }); left = r2(left - amt) }
  return { ...withCustomer, status: 'propuesta', proposal: { kind: 'parcial', customerId: c.id, allocations, advance: 0, pending: r2(totalDue - m.amount), confidence: r2(id.score * 0.8), reasons: [...reasons, `Pago inferior: saldo pendiente ${r2(totalDue - m.amount)}`, 'Aplicación FIFO por fecha de vencimiento'] } }
}

export const reconcileAll = (movs: Movement[], invoices: Invoice[], customers: Customer[]) =>
  movs.map((m) => reconcile(m, movs, invoices, customers))

export function applyProposal(p: Proposal, invoices: Invoice[], sign = 1): Invoice[] {
  return invoices.map((i) => {
    const a = p.allocations.find((x) => x.invoiceId === i.id)
    if (!a) return i
    if (p.kind === 'detraccion') return { ...i, detraccionPaid: sign > 0 }
    return { ...i, balance: r2(i.balance - sign * a.amount) }
  })
}
