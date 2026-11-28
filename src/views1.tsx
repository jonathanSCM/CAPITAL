import { useMemo, useRef, useState } from 'react'
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ArrowRight, Bot, CheckCircle2, Clock, FileUp, Inbox, Mail, MailCheck, Play, Search, Send, ShieldCheck, Sparkles, Upload, Download } from 'lucide-react'
import { useStore } from './store'
import { ACCOUNTS, bankReplies, type Bank, type Currency, type Movement } from './data'
import { Badge, Confidence, Empty, KIND, Modal, PageHeader, Pill, STATUS, cust, fdate, ftime, money, toPEN } from './ui'

export type Nav = (v: string, focus?: string) => void

// ================= DASHBOARD =================
export function Dashboard({ go }: { go: Nav }) {
  const { s, d } = useStore()
  const M = s.movements
  const by = (st: string) => M.filter((m) => m.status === st)
  const totalPEN = M.reduce((a, m) => a + toPEN(m), 0)
  const done = by('compensado')
  const auto = M.filter((m) => m.status === 'propuesta' || (m.status === 'compensado' && m.proposal && m.proposal.confidence < 1)).length
  const autoRate = s.processed ? Math.round((auto / M.length) * 100) : 0
  const chart = (Object.keys(STATUS) as (keyof typeof STATUS)[]).map((k) => ({ name: STATUS[k].label, v: by(k).length, k }))
  const colors: Record<string, string> = { nuevo: '#94a3b8', sin_ordenante: '#f59e0b', consulta_banco: '#8b5cf6', propuesta: '#2f6bff', excepcion: '#f43f5e', compensado: '#10b981' }
  const banks = [{ name: 'BCP S/', v: M.filter((m) => m.bank === 'BCP' && m.currency === 'PEN').reduce((a, m) => a + m.amount, 0) }, { name: 'BCP US$ (en S/)', v: M.filter((m) => m.bank === 'BCP' && m.currency === 'USD').reduce((a, m) => a + toPEN(m), 0) }, { name: 'BN Detracciones', v: M.filter((m) => m.bank === 'BN').reduce((a, m) => a + m.amount, 0) }]
  const openAR = s.invoices.reduce((a, i) => a + (i.currency === 'USD' ? i.balance * 3.752 : i.balance), 0)

  const kpis = [
    { label: 'Ingresos de la semana', value: money(totalPEN), sub: `${M.length} movimientos · equiv. S/`, icon: <Inbox size={18} /> },
    { label: 'Identificados automáticamente', value: s.processed ? `${autoRate}%` : '—', sub: 'sin intervención manual', icon: <Sparkles size={18} /> },
    { label: 'Requieren revisión', value: String(by('propuesta').length + by('excepcion').length + by('sin_ordenante').length), sub: `${by('excepcion').length} excepciones`, icon: <Clock size={18} /> },
    { label: 'Compensados en SAP', value: String(done.length), sub: money(done.reduce((a, m) => a + toPEN(m), 0)), icon: <CheckCircle2 size={18} /> },
  ]

  return <div className="fade-in">
    <PageHeader title="Resumen semanal de ingresos" subtitle="Semana del 23 al 27 de noviembre de 2026 · BCP y Banco de la Nación · cuentas en soles y dólares">
      {!s.processed && <button className="btn-primary" onClick={() => d({ type: 'run' })}><Play size={16} /> Ejecutar conciliación</button>}
      {s.processed && <button className="btn-primary" onClick={() => go('validacion')}>Revisar propuestas <ArrowRight size={16} /></button>}
    </PageHeader>

    {!s.processed && <div className="card mb-6 flex items-center gap-4 border-brand-100 bg-gradient-to-r from-brand-50 to-white p-5">
      <div className="rounded-lg bg-brand-600 p-2.5 text-white"><Sparkles size={20} /></div>
      <div className="flex-1"><p className="font-medium text-slate-900">13 movimientos importados esperan procesamiento</p><p className="text-sm text-slate-600">El motor identificará clientes, cruzará con partidas abiertas de SAP (FBL5N) y propondrá compensaciones. Nada se contabiliza sin su aprobación.</p></div>
      <button className="btn-primary" onClick={() => d({ type: 'run' })}><Play size={16} /> Ejecutar</button>
    </div>}

    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {kpis.map((k) => <div key={k.label} className="card p-5"><div className="flex items-center justify-between text-slate-500"><span className="text-sm">{k.label}</span><span className="rounded-lg bg-slate-100 p-1.5">{k.icon}</span></div><p className="mt-3 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">{k.value}</p><p className="mt-1 text-xs text-slate-500">{k.sub}</p></div>)}
    </div>

    <div className="mt-6 grid gap-6 lg:grid-cols-3">
      <div className="card p-5 lg:col-span-2">
        <h3 className="font-semibold text-slate-900">Estado de los movimientos</h3>
        <div className="mt-4 h-64"><ResponsiveContainer><BarChart data={chart} margin={{ left: -20 }}><CartesianGrid vertical={false} stroke="#eef2f7" /><XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} /><YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} /><Tooltip cursor={{ fill: '#f1f5f9' }} /><Bar dataKey="v" name="Movimientos" radius={[6, 6, 0, 0]}>{chart.map((c) => <Cell key={c.k} fill={colors[c.k]} />)}</Bar></BarChart></ResponsiveContainer></div>
      </div>
      <div className="card p-5">
        <h3 className="font-semibold text-slate-900">Ingresos por cuenta</h3>
        <div className="h-44"><ResponsiveContainer><PieChart><Pie data={banks} dataKey="v" innerRadius={45} outerRadius={70} paddingAngle={3}>{['#1f55e0', '#60a5fa', '#f59e0b'].map((c) => <Cell key={c} fill={c} />)}</Pie><Tooltip formatter={(v) => money(Number(v))} /></PieChart></ResponsiveContainer></div>
        <ul className="space-y-1.5 text-sm">{banks.map((b, i) => <li key={b.name} className="flex justify-between"><span className="flex items-center gap-2 text-slate-600"><span className="h-2 w-2 rounded-full" style={{ background: ['#1f55e0', '#60a5fa', '#f59e0b'][i] }} />{b.name}</span><span className="tabular-nums font-medium">{money(b.v)}</span></li>)}</ul>
      </div>
    </div>

    <div className="mt-6 grid gap-6 lg:grid-cols-3">
      <div className="card p-5 lg:col-span-2">
        <h3 className="mb-4 font-semibold text-slate-900">Cómo trabaja el sistema</h3>
        <div className="grid gap-3 sm:grid-cols-4">
          {[['IA interpreta', 'Lee correos del banco, extrae ordenantes y reconoce variantes de nombres.', Bot, 'violet'], ['Reglas verifican', 'Importes, moneda, facturas abiertas, duplicados y detracciones.', ShieldCheck, 'brand'], ['Responsable autoriza', 'Revisa cada propuesta antes de cualquier registro.', CheckCircle2, 'amber'], ['SAP contabiliza', 'SAP sigue siendo el sistema oficial de registro.', MailCheck, 'green']].map(([t, x, I, tone], i) => {
            const Icon = I as typeof Bot
            const cls = { violet: 'bg-violet-100 text-violet-700', brand: 'bg-brand-100 text-brand-700', amber: 'bg-amber-100 text-amber-700', green: 'bg-emerald-100 text-emerald-700' }[tone as string]
            return <div key={t as string} className="relative rounded-lg border border-slate-200 p-4"><span className="absolute right-3 top-3 text-xs font-mono text-slate-300">0{i + 1}</span><div className={`mb-2 inline-flex rounded-md p-1.5 ${cls}`}><Icon size={16} /></div><p className="text-sm font-semibold text-slate-900">{t as string}</p><p className="mt-1 text-xs leading-relaxed text-slate-500">{x as string}</p></div>
          })}
        </div>
      </div>
      <div className="card p-5">
        <h3 className="mb-3 font-semibold text-slate-900">Pendientes de atención</h3>
        <ul className="space-y-2 text-sm">
          {[['Propuestas por validar', by('propuesta').length, 'validacion', 'brand'], ['Abonos sin ordenante', by('sin_ordenante').length + by('consulta_banco').length, 'banco', 'amber'], ['Excepciones', by('excepcion').length, 'excepciones', 'rose']].map(([l, n, v, t]) =>
            <li key={l as string}><button onClick={() => go(v as string)} className="flex w-full items-center justify-between rounded-lg border border-slate-200 px-3 py-2.5 hover:bg-slate-50"><span>{l as string}</span><Pill tone={t as 'brand'}>{n as number}</Pill></button></li>)}
        </ul>
        <div className="mt-4 rounded-lg bg-slate-50 p-3 text-xs text-slate-600"><p className="font-medium text-slate-700">Cuentas por cobrar abiertas (SAP)</p><p className="mt-1 text-lg font-semibold tabular-nums text-slate-900">{money(openAR)}</p><p>Anticipos registrados: {s.advances.length}</p></div>
      </div>
    </div>
  </div>
}

// ================= BANDEJA DE INGRESOS =================
const TEMPLATE = 'fecha,banco,moneda,importe,ordenante,operacion,descripcion\n2026-11-28,BCP,USD,3000,MINERA PACIFICO SUR SA,00460001,TRAN.CTAS.TERC\n2026-11-28,BCP,PEN,5192,AMARU CONSULTORES,00460002,PAGO PROVEEDORES\n2026-11-28,BCP,PEN,780,,00460003,ABONO CCE\n'

export function Bandeja({ go }: { go: Nav }) {
  const { s, d } = useStore()
  const [q, setQ] = useState('')
  const [f, setF] = useState<string>('todos')
  const [sel, setSel] = useState<Movement | null>(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const file = useRef<HTMLInputElement>(null)
  const rows = useMemo(() => s.movements.filter((m) => (f === 'todos' || m.status === f || (f === 'BN' && m.bank === 'BN')) && (`${m.payer} ${m.operation} ${m.id} ${m.description} ${cust(m.customerId)?.name ?? ''}`.toLowerCase().includes(q.toLowerCase()))), [s.movements, q, f])

  const run = () => { setBusy(true); setTimeout(() => { d({ type: 'run' }); setBusy(false) }, 900) }
  const onFile = async (fl?: File) => {
    if (!fl) return
    const text = await fl.text()
    const lines = text.trim().split(/\r?\n/).slice(1)
    const base = s.movements.length
    const movs: Movement[] = lines.map((l, i) => {
      const [date, bank, currency, amount, payer, operation, description] = l.split(',').map((x) => x.trim())
      const b = (bank?.toUpperCase() === 'BN' ? 'BN' : 'BCP') as Bank, c = (currency?.toUpperCase() === 'USD' ? 'USD' : 'PEN') as Currency
      return { id: `M-${String(base + i + 1).padStart(4, '0')}`, bank: b, currency: c, date, amount: Number(amount), payer: payer ?? '', operation: operation ?? '', description: description ?? '', account: ACCOUNTS[`${b}-${c}`] ?? ACCOUNTS['BCP-PEN'], status: 'nuevo' as const }
    }).filter((m) => m.date && !isNaN(m.amount))
    d({ type: 'import', movements: movs, source: fl.name })
    setMsg(`${movs.length} movimientos importados desde ${fl.name} y procesados.`)
    if (file.current) file.current.value = ''
  }
  const download = (name: string, content: string) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([content], { type: 'text/csv' })); a.download = name; a.click() }
  const filters = [['todos', 'Todos'], ['propuesta', 'Propuestas'], ['sin_ordenante', 'Sin ordenante'], ['excepcion', 'Excepciones'], ['compensado', 'Compensados'], ['BN', 'Detracciones BN']]

  return <div className="fade-in">
    <PageHeader title="Bandeja de ingresos" subtitle="Movimientos normalizados de los extractos bancarios. Reemplaza la revisión manual del Excel bancario fila por fila.">
      <button className="btn-outline" onClick={() => download('plantilla_extracto.csv', TEMPLATE)}><Download size={16} /> Plantilla CSV</button>
      <button className="btn-outline" onClick={() => file.current?.click()}><Upload size={16} /> Importar extracto</button>
      <input ref={file} type="file" accept=".csv,.txt" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
      <button className="btn-primary" onClick={run} disabled={busy}>{busy ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" /> : <Play size={16} />} {busy ? 'Conciliando…' : 'Ejecutar conciliación'}</button>
    </PageHeader>
    {msg && <div className="mb-4 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800"><FileUp size={16} />{msg}</div>}

    <div className="card overflow-hidden">
      <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 p-3">
        <div className="relative w-72"><Search size={15} className="absolute left-3 top-2.5 text-slate-400" /><input className="input pl-9" placeholder="Buscar ordenante, operación, cliente…" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <div className="flex flex-wrap gap-1">{filters.map(([k, l]) => <button key={k} onClick={() => setF(k)} className={`rounded-lg px-3 py-1.5 text-sm ${f === k ? 'bg-ink-900 text-white' : 'text-slate-600 hover:bg-slate-100'}`}>{l}</button>)}</div>
      </div>
      <div className="overflow-x-auto"><table className="w-full">
        <thead className="bg-slate-50/70"><tr><th className="th">ID</th><th className="th">Fecha</th><th className="th">Cuenta</th><th className="th">Ordenante (banco)</th><th className="th">Operación</th><th className="th text-right">Importe</th><th className="th">Cliente identificado</th><th className="th">Estado</th></tr></thead>
        <tbody className="divide-y divide-slate-100">{rows.map((m) => <tr key={m.id} onClick={() => setSel(m)} className="cursor-pointer hover:bg-brand-50/40">
          <td className="td font-mono text-xs text-slate-500">{m.id}</td>
          <td className="td text-slate-600">{fdate(m.date)}</td>
          <td className="td"><div className="flex items-center gap-1.5"><Pill tone={m.bank === 'BN' ? 'amber' : 'brand'}>{m.bank}</Pill><span className="text-xs text-slate-500">{m.currency}</span></div></td>
          <td className="td">{m.payer ? <span className="font-medium text-slate-800">{m.payer}</span> : <span className="italic text-amber-600">— no informado —</span>}<div className="text-xs text-slate-400">{m.description}</div></td>
          <td className="td font-mono text-xs">{m.operation}</td>
          <td className="td text-right font-medium tabular-nums">{money(m.amount, m.currency)}</td>
          <td className="td text-slate-700">{cust(m.customerId)?.name ?? <span className="text-slate-400">—</span>}{m.proposal && <div className="text-xs text-slate-400">{KIND[m.proposal.kind]}</div>}</td>
          <td className="td"><Badge m={m} /></td>
        </tr>)}</tbody>
      </table></div>
      {!rows.length && <Empty icon={<Inbox />} title="Sin resultados" text="Ajusta los filtros o la búsqueda." />}
    </div>

    <Modal open={!!sel} onClose={() => setSel(null)} title={`Movimiento ${sel?.id ?? ''}`}>
      {sel && <MovementDetail m={s.movements.find((x) => x.id === sel.id)!} go={(v) => { setSel(null); go(v) }} />}
    </Modal>
  </div>
}

function MovementDetail({ m, go }: { m: Movement; go: Nav }) {
  const { s } = useStore()
  const trail = s.audit.filter((a) => a.ref === m.id)
  return <div className="space-y-4 text-sm">
    <div className="grid grid-cols-2 gap-3">
      {[['Cuenta', m.account], ['Fecha', fdate(m.date)], ['Importe', money(m.amount, m.currency)], ['N° operación', m.operation], ['Ordenante', m.payer || '— no informado —'], ['Estado', <Badge key="b" m={m} />]].map(([k, v]) => <div key={k as string}><p className="text-xs text-slate-500">{k}</p><div className="font-medium">{v}</div></div>)}
    </div>
    {m.proposal && <div className="rounded-lg border border-brand-100 bg-brand-50/50 p-3"><p className="font-medium">{KIND[m.proposal.kind]} · {cust(m.proposal.customerId)?.name}</p><ul className="mt-1 list-disc pl-5 text-slate-600">{m.proposal.reasons.map((r) => <li key={r}>{r}</li>)}</ul></div>}
    {m.exception && <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-rose-800">{m.exception.message}</div>}
    {m.sapDoc && <p className="text-emerald-700">Documento SAP: <span className="font-mono">{m.sapDoc}</span></p>}
    {trail.length > 0 && <div><p className="mb-1 text-xs font-semibold uppercase text-slate-500">Trazabilidad</p><ul className="space-y-1">{trail.map((a) => <li key={a.id} className="text-xs text-slate-600"><span className="text-slate-400">{ftime(a.ts)}</span> · <b>{a.actor}</b> · {a.action}</li>)}</ul></div>}
    <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
      {m.status === 'propuesta' && <button className="btn-primary" onClick={() => go('validacion')}>Ir a validación</button>}
      {(m.status === 'sin_ordenante' || m.status === 'consulta_banco') && <button className="btn-primary" onClick={() => go('banco')}>Ir a identificación</button>}
      {m.status === 'excepcion' && <button className="btn-primary" onClick={() => go('excepciones')}>Resolver excepción</button>}
    </div>
  </div>
}

// ================= IDENTIFICACIÓN BANCARIA (AGENTE DE CORREO) =================
export function Banco() {
  const { s, d } = useStore()
  const pending = s.movements.filter((m) => m.status === 'sin_ordenante')
  const [draft, setDraft] = useState<Movement | null>(null)
  const [to, setTo] = useState('consultas.empresas@banco-demo.pe')
  const [body, setBody] = useState('')
  const [replyFor, setReplyFor] = useState<string | null>(null)
  const [replyText, setReplyText] = useState('')
  const [waiting, setWaiting] = useState<string | null>(null)

  const open = (m: Movement) => {
    setDraft(m)
    setBody(`Estimados señores:\n\nSolicitamos su apoyo para identificar al ordenante del siguiente abono recibido en nuestra cuenta ${m.account}:\n\n• Fecha: ${fdate(m.date)} 2026\n• N° de operación: ${m.operation}\n• Importe: ${money(m.amount, m.currency)}\n• Descripción: ${m.description}\n\nAgradeceremos indicarnos razón social y RUC del ordenante.\n\nAtentamente,\nTesorería – Capital Center`)
  }
  const send = () => { if (!draft) return; d({ type: 'sendRequest', movementId: draft.id, to, subject: `Identificación de abono – Op. ${draft.operation}`, body }); setDraft(null) }
  const simulate = (reqId: string, movId: string) => {
    setWaiting(reqId)
    setTimeout(() => { d({ type: 'receiveReply', requestId: reqId, reply: bankReplies[movId] ?? `Estimados,\nLa operación corresponde al ordenante INVERSIONES GENÉRICAS S.A.C., RUC 20999888777.\nSaludos.` }); setWaiting(null) }, 1400)
  }

  return <div className="fade-in">
    <PageHeader title="Identificación bancaria" subtitle="Agente de correo: solicita al banco la identificación de abonos sin ordenante, interpreta la respuesta con IA y reprocesa el movimiento automáticamente." />
    <div className="grid gap-6 lg:grid-cols-5">
      <div className="lg:col-span-2 space-y-3">
        <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-500">Abonos sin ordenante ({pending.length})</h3>
        {pending.length === 0 && <div className="card"><Empty icon={<CheckCircle2 />} title={s.processed ? 'Todo identificado' : 'Ejecute la conciliación'} text={s.processed ? 'No hay abonos sin ordenante pendientes de consulta.' : 'Primero procese los movimientos desde la bandeja o el resumen.'} /></div>}
        {pending.map((m) => <div key={m.id} className="card p-4">
          <div className="flex items-start justify-between"><div><p className="font-mono text-xs text-slate-500">{m.id} · Op. {m.operation}</p><p className="mt-1 text-lg font-semibold tabular-nums">{money(m.amount, m.currency)}</p><p className="text-xs text-slate-500">{m.account} · {fdate(m.date)}</p></div><Badge m={m} /></div>
          <button className="btn-primary mt-3 w-full justify-center" onClick={() => open(m)}><Mail size={16} /> Generar solicitud al banco</button>
        </div>)}
      </div>
      <div className="lg:col-span-3 space-y-3">
        <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-500">Solicitudes ({s.requests.length})</h3>
        {s.requests.length === 0 && <div className="card"><Empty icon={<Mail />} title="Sin solicitudes" text="Las solicitudes enviadas al banco y sus respuestas aparecerán aquí." /></div>}
        {s.requests.map((r) => {
          const m = s.movements.find((x) => x.id === r.movementId)!
          return <div key={r.id} className="card overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3"><div className="flex items-center gap-2"><Send size={15} className="text-slate-400" /><span className="font-medium">{r.subject}</span></div><Pill tone={r.status === 'enviado' ? 'violet' : r.status === 'respondido' ? 'amber' : 'green'}>{r.status === 'enviado' ? 'Esperando respuesta' : r.status === 'respondido' ? 'Respuesta recibida' : 'Procesado'}</Pill></div>
            <div className="px-4 py-3 text-xs text-slate-500">{r.id} · Para: {r.to} · {ftime(r.sentAt)} · {money(m.amount, m.currency)}</div>
            {r.status === 'enviado' && <div className="flex flex-wrap gap-2 px-4 pb-4">
              <button className="btn-outline" disabled={waiting === r.id} onClick={() => simulate(r.id, r.movementId)}>{waiting === r.id ? <><span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-slate-300 border-t-slate-600" /> Recibiendo…</> : <><MailCheck size={16} /> Simular respuesta del banco</>}</button>
              <button className="btn-ghost" onClick={() => { setReplyFor(r.id); setReplyText('') }}>Pegar respuesta real…</button>
            </div>}
            {r.reply && <div className="grid gap-0 border-t border-slate-100 md:grid-cols-2">
              <div className="bg-slate-50 p-4"><p className="mb-2 text-xs font-semibold uppercase text-slate-500">Correo del banco</p><pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed text-slate-700">{r.reply}</pre></div>
              <div className="p-4"><p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase text-violet-600"><Bot size={14} /> Extracción IA</p>
                <dl className="space-y-2 text-sm">{[['Ordenante', r.extracted?.payer], ['RUC', r.extracted?.ruc], ['Operación', r.extracted?.operation]].map(([k, v]) => <div key={k} className="flex justify-between gap-2"><dt className="text-slate-500">{k}</dt><dd className={`text-right font-medium ${v ? 'text-slate-900' : 'text-slate-300'}`}>{v ?? 'no encontrado'}</dd></div>)}
                  <div className="flex justify-between"><dt className="text-slate-500">Confianza</dt><dd><Confidence v={r.extracted?.confidence ?? 0} /></dd></div>
                  {r.extracted?.operation && r.extracted.operation !== m.operation && <p className="rounded bg-rose-50 p-2 text-xs text-rose-700">⚠ La operación del correo no coincide con el movimiento.</p>}
                </dl>
                {r.status === 'respondido' && <button className="btn-success mt-4 w-full justify-center" disabled={!r.extracted?.payer && !r.extracted?.ruc} onClick={() => d({ type: 'processReply', requestId: r.id })}><Sparkles size={16} /> Aplicar y reprocesar</button>}
                {r.status === 'procesado' && <div className="mt-4 rounded-lg bg-slate-50 p-2.5 text-xs"><span className="text-slate-500">Resultado: </span><Badge m={m} />{m.exception && <p className="mt-1 text-rose-700">{m.exception.message}</p>}{m.proposal && <p className="mt-1 text-slate-600">{KIND[m.proposal.kind]} → {m.proposal.allocations.map((a) => a.invoiceId).join(', ')}</p>}</div>}
              </div>
            </div>}
          </div>
        })}
      </div>
    </div>

    <Modal open={!!draft} onClose={() => setDraft(null)} title="Solicitud de identificación al banco" wide>
      <div className="space-y-3">
        <div className="flex items-center gap-2 rounded-lg bg-violet-50 px-3 py-2 text-xs text-violet-700"><Bot size={14} /> Borrador redactado automáticamente. Puede editarlo antes de enviar.</div>
        <label className="block text-sm"><span className="text-slate-500">Para</span><input className="input mt-1" value={to} onChange={(e) => setTo(e.target.value)} /></label>
        <label className="block text-sm"><span className="text-slate-500">Mensaje</span><textarea className="input mt-1 h-64 font-mono text-xs" value={body} onChange={(e) => setBody(e.target.value)} /></label>
        <div className="flex justify-end gap-2"><button className="btn-ghost" onClick={() => setDraft(null)}>Cancelar</button><button className="btn-primary" onClick={send}><Send size={16} /> Enviar solicitud</button></div>
      </div>
    </Modal>
    <Modal open={!!replyFor} onClose={() => setReplyFor(null)} title="Pegar respuesta del banco">
      <p className="mb-2 text-sm text-slate-500">La IA extraerá ordenante, RUC y número de operación del texto.</p>
      <textarea className="input h-48 text-xs" value={replyText} onChange={(e) => setReplyText(e.target.value)} placeholder={'Ej.: Ordenante: EMPRESA EJEMPLO S.A.C.\nRUC: 20123456789\nN° Operación: 00453377'} />
      <div className="mt-3 flex justify-end"><button className="btn-primary" disabled={!replyText.trim()} onClick={() => { d({ type: 'receiveReply', requestId: replyFor!, reply: replyText }); setReplyFor(null) }}>Interpretar</button></div>
    </Modal>
  </div>
}
