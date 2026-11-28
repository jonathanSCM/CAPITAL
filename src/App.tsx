import { useState } from 'react'
import { AlertTriangle, BarChart3, Calculator, Database, History, Inbox, Landmark, RotateCcw, ShieldCheck } from 'lucide-react'
import { useStore } from './store'
import { Bandeja, Banco, Dashboard } from './views1'
import { Auditoria, Excepciones, Roi, SapView, Validacion } from './views2'

const NAV = [
  { id: 'dashboard', label: 'Resumen', icon: BarChart3 },
  { id: 'bandeja', label: 'Bandeja de ingresos', icon: Inbox },
  { id: 'banco', label: 'Identificación bancaria', icon: Landmark, count: 'banco' },
  { id: 'validacion', label: 'Validación', icon: ShieldCheck, count: 'propuesta' },
  { id: 'excepciones', label: 'Excepciones', icon: AlertTriangle, count: 'excepcion' },
  { id: 'sap', label: 'Partidas SAP', icon: Database },
  { id: 'auditoria', label: 'Auditoría', icon: History },
  { id: 'roi', label: 'Calculadora ROI', icon: Calculator },
]

export default function App() {
  const { s, d } = useStore()
  const [view, setView] = useState('dashboard')
  const count = (k?: string) => !k ? 0 : k === 'banco' ? s.movements.filter((m) => m.status === 'sin_ordenante').length + s.requests.filter((r) => r.status === 'respondido').length : s.movements.filter((m) => m.status === k).length
  const go = (v: string) => { setView(v); window.scrollTo(0, 0) }

  return <div className="flex min-h-full">
    <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col bg-ink-950 text-slate-300 md:flex">
      <div className="flex items-center gap-2.5 px-5 py-5">
        <div className="grid h-9 w-9 place-items-center rounded-lg bg-gradient-to-br from-brand-500 to-sky-400 font-bold text-white">C</div>
        <div><p className="text-sm font-semibold text-white">Capital Financial Hub</p><p className="text-[11px] text-slate-500">Conciliación de ingresos</p></div>
      </div>
      <nav className="flex-1 space-y-0.5 px-3">{NAV.map((n) => {
        const c = count(n.count); const active = view === n.id
        return <button key={n.id} onClick={() => go(n.id)} className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm transition ${active ? 'bg-white/10 text-white' : 'hover:bg-white/5 hover:text-white'}`}>
          <n.icon size={17} className={active ? 'text-sky-400' : 'text-slate-500'} /><span className="flex-1 text-left">{n.label}</span>
          {c > 0 && <span className={`rounded-full px-1.5 text-[11px] font-semibold ${n.count === 'excepcion' ? 'bg-rose-500/20 text-rose-300' : 'bg-sky-500/20 text-sky-300'}`}>{c}</span>}
        </button>
      })}</nav>
      <div className="m-3 rounded-lg border border-white/10 p-3 text-xs">
        <p className="text-slate-400">Usuario</p><p className="font-medium text-white">{s.user}</p>
        <button className="mt-3 flex items-center gap-1.5 text-slate-400 hover:text-white" onClick={() => { if (confirm('¿Reiniciar la demo con los datos iniciales?')) { d({ type: 'reset' }); go('dashboard') } }}><RotateCcw size={13} /> Reiniciar demo</button>
      </div>
      <p className="px-5 pb-4 text-[10px] leading-snug text-slate-600">Demo ProShop Perú · datos 100% ficticios · integración SAP simulada</p>
    </aside>
    <div className="min-w-0 flex-1">
      <header className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white/80 px-8 py-3 backdrop-blur">
        <select className="input w-auto md:hidden" value={view} onChange={(e) => go(e.target.value)}>{NAV.map((n) => <option key={n.id} value={n.id}>{n.label}</option>)}</select>
        <p className="hidden text-sm text-slate-500 md:block">La IA interpreta · las reglas verifican · el responsable autoriza · <b className="text-slate-700">SAP contabiliza</b></p>
        <span className="flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" /> Modo demo · SAP sandbox</span>
      </header>
      <main className="mx-auto max-w-7xl px-8 py-8">
        {view === 'dashboard' && <Dashboard go={go} />}
        {view === 'bandeja' && <Bandeja go={go} />}
        {view === 'banco' && <Banco />}
        {view === 'validacion' && <Validacion />}
        {view === 'excepciones' && <Excepciones />}
        {view === 'sap' && <SapView />}
        {view === 'auditoria' && <Auditoria />}
        {view === 'roi' && <Roi />}
      </main>
    </div>
  </div>
}
