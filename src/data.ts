// Datos 100% ficticios para la demo
export type Currency = 'PEN' | 'USD'
export type Bank = 'BCP' | 'BN'

export interface Customer { id: string; name: string; ruc: string; aliases: string[] }
export interface Invoice {
  id: string; customerId: string; contract: string; unit: string; currency: Currency
  total: number; detraccion: number; balance: number; detraccionPaid: boolean
  issueDate: string; dueDate: string
}
export type MovStatus = 'nuevo' | 'sin_ordenante' | 'consulta_banco' | 'propuesta' | 'excepcion' | 'compensado'
export type ProposalKind = 'exacto' | 'multiple' | 'excedente' | 'parcial' | 'detraccion'
export type ExceptionKind = 'ambigua' | 'cliente_no_identificado' | 'moneda' | 'duplicado' | 'sin_partidas' | 'autodetraccion'

export interface Allocation { invoiceId: string; amount: number }
export interface Proposal {
  kind: ProposalKind; customerId: string; allocations: Allocation[]
  advance: number; pending: number; confidence: number; reasons: string[]
}
export interface Movement {
  id: string; bank: Bank; account: string; currency: Currency; date: string; amount: number
  payer: string; operation: string; description: string; status: MovStatus
  customerId?: string; proposal?: Proposal
  exception?: { kind: ExceptionKind; message: string; candidates?: string[] }
  sapDoc?: string; identifiedBy?: 'banco' | 'ia' | 'manual'; resolution?: string
}
export interface BankRequest {
  id: string; movementId: string; to: string; subject: string; body: string
  sentAt: string; status: 'enviado' | 'respondido' | 'procesado'; reply?: string
  extracted?: { payer?: string; ruc?: string; operation?: string; confidence: number }
}
export interface AuditEntry { id: string; ts: string; user: string; actor: 'IA' | 'Reglas' | 'Usuario' | 'SAP' | 'Sistema'; action: string; detail: string; ref?: string }

export const FX = 3.752 // tipo de cambio referencial de la demo
export const ACCOUNTS: Record<string, string> = {
  'BCP-PEN': 'BCP 193-2048813-0-41 (S/)',
  'BCP-USD': 'BCP 193-2048820-1-77 (US$)',
  'BN-PEN': 'BN 00-068-123456 (Detracciones)',
}

export const customers: Customer[] = [
  { id: 'C001', name: 'Andes Logística S.A.C.', ruc: '20512345671', aliases: ['ANDES LOGISTICA', 'ANDES LOG'] },
  { id: 'C002', name: 'Minera Pacífico Sur S.A.', ruc: '20498765432', aliases: ['MINERA PACIFICO SUR', 'MIN PACIFICO SUR'] },
  { id: 'C003', name: 'Quipu Tecnología S.A.C.', ruc: '20601234568', aliases: ['QUIPU TECH', 'QUIPU TECNOLOGIA'] },
  { id: 'C004', name: 'Farmacéutica Inti S.A.', ruc: '20345678901', aliases: ['FARMA INTI', 'LAB INTI'] },
  { id: 'C005', name: 'Amaru Consultores E.I.R.L.', ruc: '20556677889', aliases: ['AMARU CONSULTORES'] },
  { id: 'C006', name: 'Seguros Cóndor S.A.', ruc: '20100200300', aliases: ['SEGUROS CONDOR'] },
  { id: 'C007', name: 'Retail Lima Norte S.A.C.', ruc: '20711122233', aliases: ['RETAIL LIMA NORTE', 'RLN'] },
  { id: 'C008', name: 'Estudio Huarango Abogados S.Civil', ruc: '20888999000', aliases: ['HUARANGO ABOGADOS'] },
]

const inv = (id: string, customerId: string, contract: string, unit: string, currency: Currency, total: number, detr: boolean, issueDate: string, dueDate: string): Invoice => {
  const detraccion = detr ? Math.round(total * 0.12) : 0
  return { id, customerId, contract, unit, currency, total, detraccion, balance: +(total - detraccion).toFixed(2), detraccionPaid: !detr, issueDate, dueDate }
}

export const seedInvoices = (): Invoice[] => [
  inv('F001-01021', 'C001', 'CTR-2023-014', 'Of. 702', 'PEN', 28320, true, '2026-11-01', '2026-11-15'),
  inv('F001-01022', 'C002', 'CTR-2022-008', 'Piso 11', 'USD', 12500, false, '2026-11-01', '2026-11-15'),
  inv('F001-01023', 'C003', 'CTR-2024-031', 'Of. 504', 'PEN', 9440, true, '2026-10-01', '2026-10-15'),
  inv('F001-01024', 'C003', 'CTR-2024-031', 'Of. 504', 'PEN', 9440, true, '2026-11-01', '2026-11-15'),
  inv('F001-01025', 'C004', 'CTR-2021-002', 'Piso 8', 'USD', 8200, false, '2026-11-01', '2026-11-15'),
  inv('F001-01026', 'C004', 'CTR-2021-002', 'Estac. 12', 'USD', 4100, false, '2026-11-01', '2026-11-15'),
  inv('F001-01027', 'C005', 'CTR-2025-019', 'Of. 301', 'PEN', 5900, true, '2026-11-01', '2026-11-15'),
  inv('F001-01028', 'C006', 'CTR-2020-005', 'Pisos 14-15', 'USD', 15000, false, '2026-11-01', '2026-11-15'),
  inv('F001-01029', 'C007', 'CTR-2023-022', 'Local 1A', 'PEN', 18880, true, '2026-11-01', '2026-11-15'),
  inv('F001-01030', 'C008', 'CTR-2025-007', 'Of. 905', 'USD', 3540, false, '2026-11-01', '2026-11-15'),
  inv('F001-01031', 'C001', 'CTR-2023-014', 'Of. 702', 'PEN', 29500, true, '2026-12-01', '2026-12-15'),
  inv('F001-01032', 'C002', 'CTR-2022-008', 'Piso 11', 'USD', 12875, false, '2026-12-01', '2026-12-15'),
]

const mv = (id: string, bank: Bank, currency: Currency, date: string, amount: number, payer: string, operation: string, description: string): Movement =>
  ({ id, bank, currency, date, amount, payer, operation, description, account: ACCOUNTS[`${bank}-${currency}`], status: 'nuevo' })

export const seedMovements = (): Movement[] => [
  mv('M-0001', 'BCP', 'PEN', '2026-11-23', 24922, 'ANDES LOGISTICA SAC', '00451238', 'TRAN.CTAS.TERC ANDES LOGISTICA SAC'),
  mv('M-0002', 'BCP', 'USD', '2026-11-23', 12500, '', '00778812', 'TRANSF INTERBANCARIA CCE'),
  mv('M-0003', 'BCP', 'PEN', '2026-11-24', 8307, 'QUIPU TECNOLOGIA SAC', '00451902', 'PAGO PROVEEDORES MASIVO'),
  mv('M-0004', 'BCP', 'USD', '2026-11-24', 12300, 'FARMACEUTICA INTI S A', '00452017', 'TRAN.CTAS.TERC FARMACEUTICA INTI'),
  mv('M-0005', 'BCP', 'PEN', '2026-11-24', 6000, 'AMARU CONSULTORES EIRL', '00452230', 'DEPOSITO EN EFECTIVO AG. SAN ISIDRO'),
  mv('M-0006', 'BCP', 'USD', '2026-11-25', 10000, 'SEGUROS CONDOR SA', '00452511', 'TRANSF INTERBANCARIA CCE'),
  mv('M-0007', 'BCP', 'PEN', '2026-11-25', 16614, 'RLN SAC', '00452788', 'PAGO PROVEEDORES MASIVO'),
  mv('M-0008', 'BN', 'PEN', '2026-11-25', 2266, 'RETAIL LIMA NORTE', '7741201', 'DEP. DETRACCION SPOT'),
  mv('M-0009', 'BCP', 'PEN', '2026-11-26', 13282.08, 'HUARANGO ABOGADOS', '00453104', 'TRAN.CTAS.TERC'),
  mv('M-0010', 'BCP', 'PEN', '2026-11-26', 3150, '', '00453377', 'ABONO CCE SIN DATOS'),
  mv('M-0011', 'BN', 'PEN', '2026-11-26', 3398, 'ANDES LOGISTICA', '7741388', 'DEP. DETRACCION SPOT'),
  mv('M-0012', 'BCP', 'PEN', '2026-11-27', 24922, 'ANDES LOGISTICA SAC', '00451238', 'TRAN.CTAS.TERC ANDES LOGISTICA SAC'),
  mv('M-0013', 'BN', 'PEN', '2026-11-27', 1416, 'CAPITAL CENTER SA', '7741502', 'DEP. DETRACCION AUTODETRACCION'),
]

// Respuestas simuladas del banco a las solicitudes de identificación
export const bankReplies: Record<string, string> = {
  'M-0002': `Estimados Capital Center:\n\nEn atención a su consulta, les informamos los datos de la operación:\n\nN° Operación: 00778812\nOrdenante: MINERA PACIFICO SUR S.A.\nRUC: 20498765432\nBanco origen: Interbank\nImporte: USD 12,500.00\n\nAtentamente,\nBanca Empresas – Mesa de Atención`,
  'M-0010': `Buen día,\n\nRespecto a la operación 00453377, el ordenante registrado es INVERSIONES KALLPA S.A.C. con RUC 20654321987, banco origen BBVA.\n\nSaludos cordiales,\nMesa de Atención Empresas`,
}

export const OWN_COMPANY = 'CAPITAL CENTER'
