import type { ReactNode } from 'react'
import { customers, FX, type Currency, type Movement, type MovStatus, type ProposalKind, type ExceptionKind } from './data'

export const money = (n: number, c: Currency | string = 'PEN') =>
  (c === 'USD' ? 'US$ ' : 'S/ ') + n.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
export const toPEN = (m: { amount: number; currency: Currency }) => (m.currency === 'USD' ? m.amount * FX : m.amount)
export const fdate = (d: string) => new Date(d + (d.length === 10 ? 'T12:00:00' : '')).toLocaleDateString('es-PE', { day: '2-digit', month: 'short' })
export const ftime = (d: string) => new Date(d).toLocaleString('es-PE', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit' })
export const cust = (id?: string) => customers.find((c) => c.id === id)

export const STATUS: Record<MovStatus, { label: string; cls: string; dot: string }> = {
  nuevo: { label: 'Por procesar', cls: 'bg-slate-100 text-slate-600', dot: 'bg-slate-400' },
  sin_ordenante: { label: 'Sin ordenante', cls: 'bg-amber-50 text-amber-700 ring-1 ring-amber-200', dot: 'bg-amber-500' },
  consulta_banco: { label: 'Consulta al banco', cls: 'bg-violet-50 text-violet-700 ring-1 ring-violet-200', dot: 'bg-violet-500' },
  propuesta: { label: 'Propuesta lista', cls: 'bg-brand-50 text-brand-700 ring-1 ring-brand-100', dot: 'bg-brand-500' },
  excepcion: { label: 'Excepción', cls: 'bg-rose-50 text-rose-700 ring-1 ring-rose-200', dot: 'bg-rose-500' },
  compensado: { label: 'Compensado', cls: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200', dot: 'bg-emerald-500' },
}
export const KIND: Record<ProposalKind, string> = { exacto: 'Pago exacto', multiple: 'Varias facturas', excedente: 'Pago superior · anticipo', parcial: 'Pago inferior · saldo', detraccion: 'Detracción' }
export const EXC: Record<ExceptionKind, string> = { ambigua: 'Facturas con igual importe', cliente_no_identificado: 'Cliente no identificado', moneda: 'Diferencia de moneda', duplicado: 'Posible duplicado', sin_partidas: 'Sin partidas abiertas', autodetraccion: 'Autodetracción' }

export const statusOf = (m: Movement) => (m.status === 'compensado' && !m.sapDoc ? { label: 'Cerrado', cls: 'bg-slate-100 text-slate-600 ring-1 ring-slate-200', dot: 'bg-slate-500' } : STATUS[m.status])

export function Badge({ m }: { m: Movement }) {
  const s = statusOf(m)
  return <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${s.cls}`}><span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} />{s.label}</span>
}
export function Pill({ children, tone = 'slate' }: { children: ReactNode; tone?: 'slate' | 'brand' | 'green' | 'amber' | 'rose' | 'violet' }) {
  const t = { slate: 'bg-slate-100 text-slate-700', brand: 'bg-brand-50 text-brand-700', green: 'bg-emerald-50 text-emerald-700', amber: 'bg-amber-50 text-amber-700', rose: 'bg-rose-50 text-rose-700', violet: 'bg-violet-50 text-violet-700' }[tone]
  return <span className={`inline-flex items-center rounded-md px-1.5 py-0.5 text-[11px] font-medium ${t}`}>{children}</span>
}
export function Confidence({ v }: { v: number }) {
  const pct = Math.round(v * 100)
  const c = pct >= 90 ? 'bg-emerald-500' : pct >= 75 ? 'bg-brand-500' : 'bg-amber-500'
  return <div className="flex items-center gap-2"><div className="h-1.5 w-16 overflow-hidden rounded-full bg-slate-200"><div className={`h-full ${c}`} style={{ width: `${pct}%` }} /></div><span className="text-xs tabular-nums text-slate-600">{pct}%</span></div>
}
export function PageHeader({ title, subtitle, children }: { title: string; subtitle?: string; children?: ReactNode }) {
  return <div className="mb-6 flex flex-wrap items-end justify-between gap-4"><div><h1 className="text-2xl font-semibold tracking-tight text-slate-900">{title}</h1>{subtitle && <p className="mt-1 max-w-3xl text-sm text-slate-500">{subtitle}</p>}</div><div className="flex flex-wrap gap-2">{children}</div></div>
}
export function Empty({ icon, title, text }: { icon: ReactNode; title: string; text: string }) {
  return <div className="flex flex-col items-center justify-center py-16 text-center"><div className="mb-3 rounded-full bg-slate-100 p-3 text-slate-400">{icon}</div><p className="font-medium text-slate-700">{title}</p><p className="mt-1 max-w-sm text-sm text-slate-500">{text}</p></div>
}
export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  if (!open) return null
  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm" onClick={onClose}>
    <div className={`card fade-in max-h-[90vh] w-full overflow-auto ${wide ? 'max-w-3xl' : 'max-w-lg'}`} onClick={(e) => e.stopPropagation()}>
      <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5"><h3 className="font-semibold text-slate-900">{title}</h3><button className="btn-ghost px-2 py-1" onClick={onClose}>✕</button></div>
      <div className="p-5">{children}</div>
    </div>
  </div>
}
