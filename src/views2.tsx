import { useMemo, useState } from 'react'
import { AlertTriangle, Check, CheckCheck, Download, FileSpreadsheet, RotateCcw, ShieldCheck, X } from 'lucide-react'
import { useStore } from './store'
import { customers, FX, type Movement } from './data'
import { Badge, Confidence, EXC, Empty, KIND, Modal, PageHeader, Pill, cust, fdate, ftime, money } from './ui'

// ================= VALIDACIÓN DE COMPENSACIONES =================
export function Validacion() {
  const { s, d } = useStore()
  const list = s.movements.filter((m) => m.status === 'propuesta')
  const done = s.movements.filter((m) => m.status === 'compensado' && m.sapDoc)
  const [selId, setSelId] = useState<string | null>(null)
  const [rej, setRej] = useState(false)
  const [reason, setReason] = useState('')
  const [rev, setRev] = useState<Movement | null>(null)
  const sel = list.find((m) => m.id === selId) ?? list[0]
  const high = list.filter((m) => (m.proposal?.confidence ?? 0) >= 0.95 && m.proposal?.kind !== 'parcial' && m.proposal?.kind !== 'excedente')

  return <div className="fade-in">
    <PageHeader title="Validación de compensaciones" subtitle="Cada propuesta muestra la evidencia y el asiento que se enviaría a SAP. Nada se contabiliza sin autorización del responsable.">
      {high.length > 0 && <button className="btn-success" onClick={() => high.forEach((m) => d({ type: 'approve', movementId: m.id, note: 'Aprobación en lote (confianza ≥ 95%)' }))}><CheckCheck size={16} /> Aprobar {high.length} de alta confianza</button>}
    </PageHeader>
    {!list.length ? <div className="card"><Empty icon={<ShieldCheck />} title="No hay propuestas pendientes" text={s.processed ? 'Todas las propuestas fueron revisadas.' : 'Ejecute la conciliación para generar propuestas.'} /></div> :
      <div className="grid gap-6 lg:grid-cols-5">
        <div className="space-y-2 lg:col-span-2">{list.map((m) => <button key={m.id} onClick={() => setSelId(m.id)} className={`card block w-full p-4 text-left transition ${sel?.id === m.id ? 'ring-2 ring-brand-500' : 'hover:border-slate-300'}`}>
          <div className="flex items-center justify-between"><span className="font-mono text-xs text-slate-500">{m.id}</span><Pill tone={m.proposal!.kind === 'exacto' || m.proposal!.kind === 'multiple' ? 'green' : m.proposal!.kind === 'detraccion' ? 'amber' : 'violet'}>{KIND[m.proposal!.kind]}</Pill></div>
          <p className="mt-1.5 font-medium text-slate-900">{cust(m.customerId)?.name}</p>
          <div className="mt-1 flex items-center justify-between"><span className="tabular-nums font-semibold">{money(m.amount, m.currency)}</span><Confidence v={m.proposal!.confidence} /></div>
        </button>)}</div>
        {sel && <ProposalCard m={sel} onApprove={() => d({ type: 'approve', movementId: sel.id })} onReject={() => { setRej(true); setReason('') }} />}
      </div>}

    {done.length > 0 && <div className="card mt-8 overflow-hidden">
      <div className="border-b border-slate-100 px-5 py-3"><h3 className="font-semibold">Compensaciones contabilizadas</h3></div>
      <table className="w-full"><thead className="bg-slate-50/70"><tr><th className="th">Doc. SAP</th><th className="th">Movimiento</th><th className="th">Cliente</th><th className="th">Facturas</th><th className="th text-right">Importe</th><th className="th"></th></tr></thead>
        <tbody className="divide-y divide-slate-100">{done.map((m) => <tr key={m.id}><td className="td font-mono text-xs text-emerald-700">{m.sapDoc}</td><td className="td font-mono text-xs">{m.id}</td><td className="td">{cust(m.customerId)?.name}</td><td className="td text-xs">{m.proposal?.allocations.map((a) => a.invoiceId).join(', ')}{m.proposal?.advance ? <Pill tone="violet">+ anticipo</Pill> : null}</td><td className="td text-right tabular-nums">{money(m.amount, m.currency)}</td><td className="td text-right"><button className="btn-danger px-2 py-1 text-xs" onClick={() => { setRev(m); setReason('') }}><RotateCcw size={13} /> Revertir</button></td></tr>)}</tbody></table>
    </div>}

    <Modal open={rej} onClose={() => setRej(false)} title="Rechazar propuesta">
      <textarea className="input h-28" placeholder="Motivo del rechazo (queda registrado en auditoría)" value={reason} onChange={(e) => setReason(e.target.value)} />
      <div className="mt-3 flex justify-end gap-2"><button className="btn-ghost" onClick={() => setRej(false)}>Cancelar</button><button className="btn-danger" disabled={!reason.trim()} onClick={() => { d({ type: 'reject', movementId: sel!.id, reason }); setRej(false) }}>Rechazar</button></div>
    </Modal>
    <Modal open={!!rev} onClose={() => setRev(null)} title={`Revertir compensación ${rev?.sapDoc ?? ''}`}>
      <p className="mb-3 text-sm text-slate-600">Se anulará el documento en SAP, se reabrirán las partidas y el movimiento volverá a procesarse.</p>
      <textarea className="input h-24" placeholder="Motivo de la reversión" value={reason} onChange={(e) => setReason(e.target.value)} />
      <div className="mt-3 flex justify-end gap-2"><button className="btn-ghost" onClick={() => setRev(null)}>Cancelar</button><button className="btn-danger" disabled={!reason.trim()} onClick={() => { d({ type: 'reverse', movementId: rev!.id, reason }); setRev(null) }}><RotateCcw size={15} /> Revertir</button></div>
    </Modal>
  </div>
}

function ProposalCard({ m, onApprove, onReject }: { m: Movement; onApprove: () => void; onReject: () => void }) {
  const { s } = useStore()
  const p = m.proposal!
  const c = cust(p.customerId)!
  const cur = m.currency
  const lines = p.kind === 'detraccion'
    ? [{ acct: '104103 Banco de la Nación – Detracciones', dh: 'Debe', amt: m.amount }, { acct: `121201 Cliente ${c.ruc} (detracción ${p.allocations[0].invoiceId})`, dh: 'Haber', amt: m.amount }]
    : [{ acct: `${cur === 'USD' ? '104102 BCP US$' : '104101 BCP S/'}`, dh: 'Debe', amt: m.amount }, ...p.allocations.map((a) => ({ acct: `121201 Cliente ${c.ruc} · ${a.invoiceId}`, dh: 'Haber', amt: a.amount })), ...(p.advance ? [{ acct: `122101 Anticipos de clientes · ${c.ruc}`, dh: 'Haber', amt: p.advance }] : [])]
  return <div className="card fade-in lg:col-span-3" key={m.id}>
    <div className="border-b border-slate-100 p-5">
      <div className="flex items-start justify-between gap-4"><div><p className="text-xs text-slate-500">{m.id} · {m.account} · Op. {m.operation} · {fdate(m.date)}</p><h3 className="mt-1 text-lg font-semibold">{c.name}</h3><p className="text-xs text-slate-500">RUC {c.ruc} · ordenante en banco: “{m.payer}”{m.identifiedBy === 'banco' && <> · <Pill tone="violet">identificado vía correo</Pill></>}</p></div><div className="text-right"><p className="text-2xl font-semibold tabular-nums">{money(m.amount, cur)}</p><Pill tone="brand">{KIND[p.kind]}</Pill></div></div>
    </div>
    <div className="space-y-5 p-5">
      <div><p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Evidencia del motor de reglas</p><ul className="space-y-1.5">{p.reasons.map((r) => <li key={r} className="flex items-start gap-2 text-sm"><Check size={15} className="mt-0.5 shrink-0 text-emerald-600" />{r}</li>)}</ul></div>
      <div><p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Partidas abiertas afectadas (FBL5N)</p>
        <table className="w-full overflow-hidden rounded-lg border border-slate-200 text-sm"><thead className="bg-slate-50"><tr><th className="th">Factura</th><th className="th">Contrato</th><th className="th text-right">Saldo</th><th className="th text-right">Aplicar</th><th className="th text-right">Queda</th></tr></thead>
          <tbody>{p.allocations.map((a) => { const i = s.invoices.find((x) => x.id === a.invoiceId)!; const bal = p.kind === 'detraccion' ? i.detraccion : i.balance; return <tr key={a.invoiceId} className="border-t border-slate-100"><td className="td font-mono text-xs">{i.id}</td><td className="td text-xs text-slate-600">{i.contract} · {i.unit}</td><td className="td text-right tabular-nums">{money(bal, p.kind === 'detraccion' ? 'PEN' : i.currency)}</td><td className="td text-right font-medium tabular-nums text-brand-700">{money(a.amount, m.currency)}</td><td className="td text-right tabular-nums">{money(Math.max(0, bal - a.amount), m.currency)}</td></tr> })}</tbody></table>
        {p.advance > 0 && <p className="mt-2 rounded-lg bg-violet-50 px-3 py-2 text-sm text-violet-800">Excedente de {money(p.advance, cur)} se registrará como <b>anticipo</b> del cliente.</p>}
        {p.pending > 0 && <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">Pago inferior: quedará un <b>saldo pendiente</b> de {money(p.pending, cur)}.</p>}
      </div>
      <div><p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Asiento propuesto para SAP · clase DZ</p>
        <div className="overflow-hidden rounded-lg bg-ink-950 font-mono text-xs text-slate-300">{lines.map((l, i) => <div key={i} className="flex justify-between border-b border-white/5 px-4 py-2"><span><span className={l.dh === 'Debe' ? 'text-sky-400' : 'text-emerald-400'}>{l.dh === 'Debe' ? '40' : '50'}</span>  {l.acct}</span><span>{l.dh === 'Debe' ? money(l.amt, cur) : ''}<span className="inline-block w-36 text-right">{l.dh === 'Haber' ? money(l.amt, cur) : ''}</span></span></div>)}</div>
      </div>
    </div>
    <div className="flex items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/60 px-5 py-4">
      <p className="text-xs text-slate-500">Autoriza: {s.user}</p>
      <div className="flex gap-2"><button className="btn-danger" onClick={onReject}><X size={16} /> Rechazar</button><button className="btn-success" onClick={onApprove}><Check size={16} /> Aprobar y enviar a SAP</button></div>
    </div>
  </div>
}

// ================= EXCEPCIONES =================
export function Excepciones() {
  const { s, d } = useStore()
  const list = s.movements.filter((m) => m.status === 'excepcion')
  const [assign, setAssign] = useState<Record<string, string>>({})
  return <div className="fade-in">
    <PageHeader title="Gestión de excepciones" subtitle="Casos que el sistema no decide automáticamente: ambigüedades, diferencias de moneda, duplicados, autodetracciones y clientes no identificados." />
    {!list.length && <div className="card"><Empty icon={<AlertTriangle />} title="Sin excepciones abiertas" text={s.processed ? 'Todas las excepciones fueron resueltas.' : 'Ejecute la conciliación primero.'} /></div>}
    <div className="grid gap-4 lg:grid-cols-2">{list.map((m) => {
      const e = m.exception!
      return <div key={m.id} className="card fade-in overflow-hidden">
        <div className="flex items-start justify-between border-b border-slate-100 p-4"><div><div className="flex items-center gap-2"><AlertTriangle size={16} className="text-rose-500" /><span className="font-semibold">{EXC[e.kind]}</span></div><p className="mt-1 text-xs text-slate-500">{m.id} · {m.bank} · Op. {m.operation} · {fdate(m.date)}</p></div><div className="text-right"><p className="font-semibold tabular-nums">{money(m.amount, m.currency)}</p><p className="text-xs text-slate-500">{m.payer || 'sin ordenante'}</p></div></div>
        <div className="space-y-3 p-4 text-sm">
          <p className="text-slate-700">{e.message}</p>
          {e.kind === 'ambigua' && <div className="space-y-2">{e.candidates!.map((id) => { const i = s.invoices.find((x) => x.id === id)!; return <div key={id} className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2"><div><span className="font-mono text-xs">{id}</span><span className="ml-2 text-xs text-slate-500">emitida {fdate(i.issueDate)} · vence {fdate(i.dueDate)}</span></div><button className="btn-outline px-2 py-1 text-xs" onClick={() => d({ type: 'resolveAmbiguous', movementId: m.id, invoiceId: id })}>Compensar esta</button></div> })}</div>}
          {e.kind === 'moneda' && e.candidates!.map((id) => { const i = s.invoices.find((x) => x.id === id)!; const conv = +(i.balance * FX).toFixed(2); const diff = +(m.amount - conv).toFixed(2); return <div key={id} className="rounded-lg border border-slate-200 p-3"><div className="grid grid-cols-3 gap-2 text-xs"><div><p className="text-slate-500">Factura {id}</p><p className="font-medium">{money(i.balance, i.currency)}</p></div><div><p className="text-slate-500">Al T.C. {FX}</p><p className="font-medium">{money(conv)}</p></div><div><p className="text-slate-500">Dif. de cambio</p><p className={`font-medium ${diff ? 'text-amber-700' : 'text-emerald-700'}`}>{money(diff)}</p></div></div><button className="btn-outline mt-2 px-2 py-1 text-xs" onClick={() => d({ type: 'resolveFx', movementId: m.id, invoiceId: id, fxDiff: diff })}>Validar conversión y compensar</button></div> })}
          {e.kind === 'cliente_no_identificado' && <div className="flex gap-2"><select className="input" value={assign[m.id] ?? ''} onChange={(ev) => setAssign({ ...assign, [m.id]: ev.target.value })}><option value="">Asignar cliente manualmente…</option>{customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select><button className="btn-primary" disabled={!assign[m.id]} onClick={() => d({ type: 'assignCustomer', movementId: m.id, customerId: assign[m.id] })}>Reprocesar</button></div>}
          <div className="flex flex-wrap gap-2 pt-1">
            {e.kind === 'duplicado' && <button className="btn-outline text-xs" onClick={() => d({ type: 'dismiss', movementId: m.id, resolution: 'Marcado como duplicado del extracto; no se contabiliza' })}>Confirmar duplicado y descartar</button>}
            {e.kind === 'autodetraccion' && <button className="btn-outline text-xs" onClick={() => d({ type: 'dismiss', movementId: m.id, resolution: 'Autodetracción derivada a contabilidad para asiento específico' })}>Derivar a contabilidad</button>}
            {(e.kind === 'cliente_no_identificado' || e.kind === 'sin_partidas') && <button className="btn-outline text-xs" onClick={() => d({ type: 'dismiss', movementId: m.id, resolution: 'Registrado como ingreso por identificar (cta. transitoria)' })}>Enviar a cuenta transitoria</button>}
          </div>
        </div>
      </div>
    })}</div>
  </div>
}

// ================= PARTIDAS ABIERTAS SAP =================
export function SapView() {
  const { s } = useStore()
  const [only, setOnly] = useState(true)
  const rows = s.invoices.filter((i) => !only || i.balance > 0.005 || !i.detraccionPaid)
  return <div className="fade-in">
    <PageHeader title="Partidas abiertas de clientes" subtitle="Vista equivalente a la transacción FBL5N de SAP (datos simulados). Se actualiza al contabilizar o revertir compensaciones.">
      <label className="flex items-center gap-2 text-sm text-slate-600"><input type="checkbox" checked={only} onChange={(e) => setOnly(e.target.checked)} /> Solo partidas abiertas</label>
    </PageHeader>
    <div className="mb-4 grid gap-3 sm:grid-cols-4">{[['SAP', 'S/4HANA (por confirmar)', 'green'], ['BCP', 'Extracto diario', 'green'], ['Banco de la Nación', 'Extracto detracciones', 'green'], ['Eureka', 'Conector · por evaluar', 'amber']].map(([a, b, t]) => <div key={a} className="card flex items-center justify-between px-4 py-3"><div><p className="text-sm font-medium">{a}</p><p className="text-xs text-slate-500">{b}</p></div><span className={`h-2.5 w-2.5 rounded-full ${t === 'green' ? 'bg-emerald-500' : 'bg-amber-400'}`} /></div>)}</div>
    <div className="card overflow-x-auto"><table className="w-full">
      <thead className="bg-slate-50/70"><tr><th className="th">Factura</th><th className="th">Cliente</th><th className="th">Contrato / unidad</th><th className="th">Vence</th><th className="th text-right">Total</th><th className="th text-right">Detracción</th><th className="th text-right">Saldo</th><th className="th">Estado</th></tr></thead>
      <tbody className="divide-y divide-slate-100">{rows.map((i) => <tr key={i.id}>
        <td className="td font-mono text-xs">{i.id}</td><td className="td">{cust(i.customerId)?.name}</td><td className="td text-xs text-slate-600">{i.contract} · {i.unit}</td><td className="td text-xs">{fdate(i.dueDate)}</td>
        <td className="td text-right tabular-nums">{money(i.total, i.currency)}</td>
        <td className="td text-right tabular-nums text-xs">{i.detraccion ? <span className={i.detraccionPaid ? 'text-emerald-600' : 'text-amber-600'}>{money(i.detraccion)} {i.detraccionPaid ? '✓' : '•'}</span> : '—'}</td>
        <td className="td text-right font-medium tabular-nums">{money(i.balance, i.currency)}</td>
        <td className="td">{i.balance < 0.005 ? <Pill tone="green">Compensada</Pill> : i.balance < i.total - i.detraccion ? <Pill tone="amber">Parcial</Pill> : <Pill>Abierta</Pill>}</td>
      </tr>)}</tbody>
    </table></div>
    {s.advances.length > 0 && <div className="card mt-6 p-5"><h3 className="mb-2 font-semibold">Anticipos de clientes</h3>{s.advances.map((a) => <p key={a.movementId} className="text-sm">{cust(a.customerId)?.name} · <span className="tabular-nums font-medium">{money(a.amount, a.currency)}</span> <span className="text-xs text-slate-500">({a.movementId})</span></p>)}</div>}
  </div>
}

// ================= AUDITORÍA =================
export function Auditoria() {
  const { s } = useStore()
  const [actor, setActor] = useState('Todos')
  const rows = s.audit.filter((a) => actor === 'Todos' || a.actor === actor)
  const tone = { IA: 'violet', Reglas: 'brand', Usuario: 'amber', SAP: 'green', Sistema: 'slate' } as const
  const exportCsv = () => { const csv = 'fecha,actor,usuario,accion,detalle,referencia\n' + s.audit.map((a) => [a.ts, a.actor, a.user, a.action, a.detail, a.ref ?? ''].map((x) => `"${String(x).replace(/"/g, '""')}"`).join(',')).join('\n'); const el = document.createElement('a'); el.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv' })); el.download = 'auditoria_conciliacion.csv'; el.click() }
  return <div className="fade-in">
    <PageHeader title="Auditoría y trazabilidad" subtitle="Registro inmutable de decisiones, evidencias, responsables y modificaciones. 100% de las operaciones quedan trazadas.">
      <button className="btn-outline" onClick={exportCsv}><Download size={16} /> Exportar CSV</button>
    </PageHeader>
    <div className="mb-4 flex gap-1">{['Todos', 'IA', 'Reglas', 'Usuario', 'SAP', 'Sistema'].map((a) => <button key={a} onClick={() => setActor(a)} className={`rounded-lg px-3 py-1.5 text-sm ${actor === a ? 'bg-ink-900 text-white' : 'text-slate-600 hover:bg-slate-100'}`}>{a}</button>)}</div>
    <div className="card divide-y divide-slate-100">{rows.map((a) => <div key={a.id} className="flex items-start gap-4 px-5 py-3.5">
      <span className="w-36 shrink-0 font-mono text-xs text-slate-400">{ftime(a.ts)}</span>
      <span className="w-20 shrink-0"><Pill tone={tone[a.actor]}>{a.actor}</Pill></span>
      <div className="min-w-0 flex-1"><p className="text-sm font-medium text-slate-900">{a.action}</p><p className="text-xs text-slate-500">{a.detail}</p></div>
      <span className="shrink-0 text-xs text-slate-500">{a.user}</span>
    </div>)}</div>
  </div>
}

// ================= CALCULADORA ROI =================
export function Roi() {
  const [v, setV] = useState({ hours: 12, rate: 45, reduction: 60, errors: 2, errorCost: 600, investment: 15000, monthly: 600 })
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement>) => setV({ ...v, [k]: Number(e.target.value) })
  const r = useMemo(() => {
    const laborYear = v.hours * 52 * v.rate * (v.reduction / 100)
    const errorsYear = v.errors * 12 * v.errorCost * 0.8
    const benefit = laborYear + errorsYear
    const costYear = v.monthly * 12
    const net = benefit - costYear
    const payback = net > 0 ? v.investment / (net / 12) : Infinity
    return { laborYear, errorsYear, benefit, costYear, net, payback, roi3: ((net * 3 - v.investment) / v.investment) * 100, hoursSaved: v.hours * 52 * v.reduction / 100 }
  }, [v])
  const field = (k: keyof typeof v, label: string, min: number, max: number, step: number, fmt: (n: number) => string) =>
    <label className="block"><div className="flex justify-between text-sm"><span className="text-slate-600">{label}</span><span className="font-medium tabular-nums">{fmt(v[k])}</span></div><input type="range" min={min} max={max} step={step} value={v[k]} onChange={set(k)} className="mt-2 w-full accent-brand-600" /></label>
  return <div className="fade-in">
    <PageHeader title="Calculadora de retorno" subtitle="Escenarios de ahorro. No incluye IGV, licencias SAP ni costos bancarios. Son objetivos de diseño, no resultados garantizados: primero debe medirse el desempeño actual." />
    <div className="grid gap-6 lg:grid-cols-5">
      <div className="card space-y-5 p-6 lg:col-span-2">
        {field('hours', 'Horas semanales de conciliación', 2, 40, 1, (n) => `${n} h`)}
        {field('rate', 'Costo por hora (con cargas)', 20, 150, 5, (n) => money(n))}
        {field('reduction', 'Reducción del trabajo manual', 30, 90, 5, (n) => `${n}%`)}
        {field('errors', 'Errores de compensación / mes', 0, 10, 1, (n) => String(n))}
        {field('errorCost', 'Costo de reprocesar un error', 100, 3000, 100, (n) => money(n))}
        {field('investment', 'Inversión inicial', 5000, 60000, 500, (n) => money(n))}
        {field('monthly', 'Soporte / operación mensual', 0, 3000, 100, (n) => money(n))}
      </div>
      <div className="space-y-4 lg:col-span-3">
        <div className="grid gap-4 sm:grid-cols-3">{[['Beneficio anual', money(r.benefit)], ['Beneficio neto anual', money(r.net)], ['Recuperación', isFinite(r.payback) ? `${r.payback.toFixed(1)} meses` : 'No se recupera']].map(([a, b]) => <div key={a} className="card p-5"><p className="text-sm text-slate-500">{a}</p><p className="mt-2 text-2xl font-semibold tabular-nums">{b}</p></div>)}</div>
        <div className="card p-5"><h3 className="mb-3 font-semibold">Desglose</h3><dl className="space-y-2 text-sm">{[['Horas liberadas al año', `${Math.round(r.hoursSaved)} h`], ['Ahorro en horas de trabajo', money(r.laborYear)], ['Errores evitados (80%)', money(r.errorsYear)], ['Costo operativo anual', '− ' + money(r.costYear)], ['ROI a 3 años', `${r.roi3.toFixed(0)}%`]].map(([a, b]) => <div key={a} className="flex justify-between border-b border-dashed border-slate-200 pb-2"><dt className="text-slate-600">{a}</dt><dd className="font-medium tabular-nums">{b}</dd></div>)}</dl></div>
        <div className="card flex gap-3 border-amber-200 bg-amber-50/60 p-4 text-sm text-amber-900"><FileSpreadsheet size={18} className="shrink-0" /><p>Si el volumen es bajo, el ahorro en horas por sí solo puede no justificar el proyecto. El argumento completo incluye continuidad operativa (dependencia de una persona), riesgo contable y disponibilidad oportuna de información para la gerencia.</p></div>
      </div>
    </div>
  </div>
}

export { Badge }
