/**
 * Modelos da API Brisa (REST v1), alinhados com `docs/openapi.json` e com as respostas reais da API.
 * Os campos opcionais (`?`) podem não vir na resposta quando não têm valor.
 */

/** Uma página de uma lista: `page` começa em 0, `size` é no máximo 200. */
export interface Page<T> {
  items: T[]
  page: number
  size: number
  total: number
}

export interface PageParams {
  /** Página, a partir de 0. */
  page?: number
  /** Itens por página, de 1 a 200 (por omissão 50). */
  size?: number
}

/** Valores livres (string) são aceites para não partir com valores novos da API. */
type Open<T extends string> = T | (string & {})

// ---------------------------------------------------------------- documentos

/** Tipos que se emitem com `documents.issue`: quais estão abertos para a empresa diz `documents.types()`. */
export type IssuableDocumentType = Open<'FT' | 'FR' | 'TV' | 'PF'>
/** Todos os tipos: os recibos (`RC`, `RG`) e as notas de crédito (`NC`) nascem dos pagamentos e das anulações. */
export type DocumentType = Open<IssuableDocumentType | 'RC' | 'RG' | 'NC'>
export type DocumentState = Open<'issued' | 'paid' | 'cancelled' | 'rectified'>
export type PaymentMethod = Open<'cash' | 'credit_card' | 'debit_card' | 'transfer' | 'check' | 'multicaixa' | 'other'>

/** Um imposto de uma linha: tem de coincidir com um imposto da empresa (ver `catalog.taxes()`). */
export interface LineTax {
  /** Ex.: `IVA 14%`. */
  name: string
  /** Ex.: `14`. */
  percentage: number
  /** Ex.: `IVA`. */
  taxType: string
  /** Ex.: `NOR`, `ISE`. */
  taxCode: string
  /** De 1 a 10, sem repetir na linha. */
  calculationOrder: number
  withholding?: boolean
  /** `AO` ou `AO-CAB`. */
  countryRegion?: string
  reasonCode?: string
}

/** O cliente escrito no próprio documento (em alternativa a `clientId`). */
export interface DocumentCustomer {
  name: string
  /** NIF (9 ou 10 dígitos) ou BI; consumidor final `999999999`. */
  taxId?: string
  address?: string
  email?: string
  phone?: string
  /** ISO 3166-1 alfa-2, ex.: `AO`. */
  country?: string
}

export interface DocumentLineInput {
  quantity: number
  /** Código de um produto do catálogo: traz descrição, preço e impostos. */
  productCode?: string
  /** Obrigatória sem `productCode`. */
  description?: string
  /** Obrigatório sem `productCode`. */
  unitPrice?: number
  /** Obrigatório sem `productCode` (no máximo 5). */
  taxes?: LineTax[]
  discountPercent?: number
  discountAmount?: number
  /** Motivo de isenção `M00`…`M94`, obrigatório em linhas isentas ou não sujeitas. */
  exemptionCode?: string
  exemptionReason?: string
}

/** Um meio de pagamento e o que se pagou com ele. */
export interface PaymentPart {
  method: PaymentMethod
  /** Maior que zero, com no máximo 2 casas decimais. */
  amount: number
}

/**
 * Como uma venda direta (`FR`, `TV`) foi paga: **um meio** e o valor entregue (`amountReceived`, por omissão exatamente o total), **ou vários meios ao mesmo tempo**
 * (`payments`, até 6: parte em numerário, parte no TPA, parte em transferência), nunca os dois. O que se paga cobre o total; o troco (o que se pagou a mais) sai do
 * numerário, por isso os meios que não são numerário não podem somar mais do que o total (`422`). Uma lista de um só meio vale como um só meio.
 */
export type PaymentAtIssue = { method: PaymentMethod; amountReceived?: number; payments?: undefined } | { payments: PaymentPart[]; method?: undefined; amountReceived?: undefined }

/** Como pagar uma fatura: o banco, o titular, o IBAN, o n.º de conta, a chave Kwik e o número do Multicaixa Express (todos opcionais, uma linha cada). */
export interface BankDetails {
  bankName: string
  holder: string
  /** O IBAN como se escreve (não é verificado); imprime-se tal e qual. */
  iban: string
  accountNumber: string
  kwikKey: string
  expressNumber: string
  notes: string
}

export interface IssueDocumentRequest {
  type: IssuableDocumentType
  lines: DocumentLineInput[]
  /** Use este ou `customer`. */
  clientId?: number
  customer?: DocumentCustomer
  /** Omita: é sempre o dia da emissão (em Luanda). */
  issueDate?: string
  /** Data do facto tributável (AAAA-MM-DD). */
  eventDate?: string
  /** Confirma a emissão fora do prazo do `eventDate`. */
  lateIssue?: boolean
  /** Só `AOA`, por agora. */
  currency?: string
  /** Obrigatório em `FR` e `TV`. */
  payment?: PaymentAtIssue
  settlementAmount?: number
  retentionType?: string
  /** AAAA-MM-DD, no máximo 365 dias depois da emissão. */
  dueDate?: string
  paymentTermsDays?: number
  notes?: string
  contingency?: boolean
  /**
   * Só em `FT` e `PF` (faturas a pagar mais tarde): os dados bancários **desta** fatura. Sem isto, leva os da empresa (`company.bank()`). Cada campo é opcional;
   * a fatura imprime-os enquanto estiver por pagar.
   */
  bankDetails?: Partial<BankDetails>
  /** `false`: esta fatura não leva dados bancários. */
  printBankDetails?: boolean
}

/** Resposta de uma emissão (documento, recibo ou nota de crédito). */
export interface IssuedDocument {
  id: number
  /** Ex.: `FT FT2026/1`. */
  number: string
  sequence: number
  hash: string
  /** Os caracteres 1, 11, 21 e 31 do hash, como impressos (vazio nos recibos). */
  hashControl: string
  grossTotal: number
}

export interface ListDocumentsParams extends PageParams {
  type?: DocumentType
  state?: DocumentState
  /** Emitidos a partir de (AAAA-MM-DD). */
  from?: string
  /** Emitidos até (AAAA-MM-DD). */
  to?: string
  customerTaxId?: string
  /** Código(s) de filial, separados por vírgula: os documentos emitidos lá (os anteriores às filiais contam como da Sede). */
  branch?: string
  /** Texto livre. */
  q?: string
  sort?: Open<'id' | 'number' | 'issueDate' | 'systemEntry' | 'gross' | 'net' | 'customerName' | 'type' | 'amountDue' | 'state'>
  dir?: 'asc' | 'desc'
}

/** Um documento numa lista. */
export interface DocumentSummary {
  id: number
  number: string
  type: DocumentType
  state: DocumentState
  issueDate: string
  systemEntry: string
  customerTaxId: string
  customerName: string
  grossTotal: number
  netTotal: number
  taxPayable: number
  payable: number
  amountDue: number
  currency: string
  /** `VALID`, `INVALID`... (ausente na sandbox e antes da resposta da AGT). */
  agtStatus?: string
  issuedBy?: string
  /** Ex.: `API: Integração principal`. */
  issuedByName?: string
  offline: boolean
  synced: boolean
  dueDate?: string
  overdue?: boolean
}

export interface DocumentLine {
  number: number
  productCode?: string | null
  description: string
  quantity: number
  unitPrice: number
  netTotal: number
  taxTotal: number
  grossTotal: number
}

/** Um documento, com linhas, totais, valor em dívida e estado na AGT. */
export interface DocumentDetail {
  id: number
  number: string
  type: DocumentType
  state: DocumentState
  issueDate: string
  systemEntry: string
  dueDate?: string
  customerTaxId: string
  customerName: string
  customerAddress?: string
  customerEmail?: string
  customerPhone?: string
  customerCountry?: string
  netTotal: number
  taxPayable: number
  grossTotal: number
  retention: number
  payable: number
  amountDue: number
  hash: string
  hashControl: string
  offline: boolean
  syncedWithAgt: boolean
  agtStatus?: string
  agtRequestId?: string
  /** `REFUSED` quando a AGT recusou a anulação. */
  agtCancelStatus?: string | null
  /** O meio de pagamento (`mixed` quando foram vários: ver `payments`). */
  paymentMethod?: PaymentMethod | 'mixed' | null
  /** O que se entregou (numa venda direta); o troco é isto menos `payable`. */
  amountReceived?: number | null
  /** Os meios, quando foram vários; vazio quando foi um só. */
  payments?: PaymentPart[]
  /** Como pagar, tal como a fatura dizia ao ser emitida; `null` quando não dizia nada. */
  bankDetails?: BankDetails | null
  lines: DocumentLine[]
  [extra: string]: unknown
}

export interface PdfOptions {
  /**
   * `a4` (por omissão), `a5` (o A4 reduzido a meia folha), `thermal80` (talão para rolo de 80 mm; `thermal` é o mesmo) ou `thermal58` (rolo de 58 mm).
   * Os talões só existem para FR, TV, RC e RG.
   */
  format?: 'a4' | 'a5' | 'thermal' | 'thermal80' | 'thermal58'
  /** `original` (por omissão) ou `second` (2.ª via). */
  copy?: 'original' | 'second'
}

/** O documento exportado como dados (`documents.export`). */
export interface DocumentExport {
  documentNo: string
  type: DocumentType
  sequence: number
  issueDate: string
  dueDate?: string
  systemEntry: string
  state: DocumentState
  status: string
  hash: string
  currency: string
  supplier: Record<string, string>
  customer: Record<string, string>
  totals: { net: number; tax: number; gross: number; retention: number; payable: number; settlement: number }
  paymentMethod?: string
  agt?: { status?: string; synced: boolean; offline: boolean }
  issuedBy?: string
  series?: string
  items: Array<{
    line: number
    description: string
    quantity: number
    unitPrice: number
    discount: number
    taxes: Array<{ type: string; code: string; percentage: number; base: number; amount: number; withholding: boolean }>
    net: number
    tax: number
    gross: number
  }>
  payments?: Array<{ receipt: string; amount: number; method: string; date: string; reversed: boolean }>
  creditNotes?: Array<{ issueDate: string; documentNo: string; gross: number }>
  [extra: string]: unknown
}

export interface PayDocumentRequest {
  method: PaymentMethod
  /** Sem ele, paga tudo o que falta. Até 2 casas decimais. */
  amount?: number
}

export interface PaymentResult {
  /** O recibo (`RC`); `null` quando não havia nada a pagar. */
  receipt: IssuedDocument | null
}

export interface GlobalPaymentRequest {
  /** De 1 a 100 faturas (`FT`) do mesmo cliente, sem repetir. */
  documentIds: number[]
  method: PaymentMethod
}

export interface CancelDocumentRequest {
  /** Até 500 caracteres. */
  reason: string
  /** Obrigatório numa fatura já emitida (Art. 8.º n.º 8). */
  basis?: 'emitter_identification' | 'not_sent_to_acquirer'
}

export interface RectifyDocumentRequest {
  reason: string
  /** Obrigatório num talão de venda (`TV`): quem devolve. */
  customerName?: string
  /** Obrigatório num talão de venda (`TV`): NIF de quem devolve (não `999999999`). */
  customerNif?: string
}

export interface CreditNoteRequest extends RectifyDocumentRequest {
  /** Linhas a creditar; sem `lines` credita tudo. */
  lines?: Array<{ line: number; quantity: number }>
}

export interface CreditedLine {
  line: number
  description: string
  quantity: number
  credited: number
  remaining: number
}

export interface SendDocumentRequest {
  /** Com uma chave de API, só o e-mail do cliente que consta do documento (por omissão). */
  to?: string[]
  copy?: 'original' | 'second'
}

export interface SendResult {
  queued: number
  recipients: string[]
}

export interface DocumentHistory {
  document: string
  state: DocumentState
  events: Array<{ id: number; at: string; subject: string; action: string; target: string; detail?: unknown }>
  sends: unknown[]
}

// ---------------------------------------------------------------- clientes

export interface ClientInput {
  name: string
  /** Obrigatório ao atualizar (o PUT substitui tudo). */
  taxId?: string
  clientType?: 'individual' | 'company'
  email?: string
  phone?: string
  address?: string
  city?: string
  postalCode?: string
  country?: string
  paymentTermsDays?: number
  comments?: string
}

export interface Client {
  id: number
  name: string
  taxId: string
  clientType: string
  email: string
  phone: string
  address: string
  city: string
  postalCode: string
  country: string
  paymentTermsDays: number
  comments: string
  active: boolean
  createdAt: string
  /** Só numa lista pedida com `totals: true` (e nunca para o consumidor final): o que se faturou ao cliente (faturas, vendas diretas e notas de débito, menos notas de crédito). */
  invoiced?: number
  /** Idem: o que o cliente ainda deve. */
  amountDue?: number
  /** Idem: a data da última fatura (AAAA-MM-DD). */
  lastInvoiceDate?: string
  /** Idem: quantos documentos de venda. */
  documents?: number
}

export interface ListClientsParams extends PageParams {
  /** Texto a procurar no nome ou NIF. */
  q?: string
  /** Só ativos (por omissão `true`). */
  activeOnly?: boolean
  /**
   * A ordem: `campo[:asc|:desc][,campo...]` entre `name` (por omissão), `taxId`, `city`, `createdAt` e, que pedem os totais, `invoiced`, `due`, `lastInvoice`, `documents`.
   */
  sort?: string
  /** `true` inverte um campo que não diga a direção. */
  desc?: boolean
  /** Acrescenta a cada cliente `invoiced`, `amountDue`, `lastInvoiceDate` e `documents`. */
  totals?: boolean
}

/** Um movimento da conta corrente: débito (o que o cliente passou a dever) ou crédito (o que pagou ou lhe foi creditado), com o saldo a seguir. */
export interface StatementEntry {
  date: string
  reference: string
  type: string
  description: string
  debit: number
  credit: number
  balance: number
}

/** A conta corrente de um cliente: faturas, notas de crédito e recibos dia a dia; um saldo positivo é o que o cliente deve. */
export interface ClientStatement {
  clientId: number
  taxId: string
  name: string
  from: string
  to: string
  opening: number
  entries: StatementEntry[]
  debits: number
  credits: number
  closing: number
}

// ---------------------------------------------------------------- produtos e catálogo

export interface ProductTaxRef {
  /** O `id` de `catalog.taxes()`. */
  taxId: number
  order: number
}

export interface ProductInput {
  name: string
  /** `product` ou `service` (obrigatório). */
  type: 'product' | 'service'
  price?: number
  unit?: string
  description?: string
  categoryId?: number
  /** Omitido: o produto fica com os impostos que tinha. `[]` tira-os. */
  taxes?: ProductTaxRef[]
  exemptionCode?: string
  retentionType?: string
  trackStock?: boolean
  minStockLevel?: number
  active?: boolean
}

export interface Product {
  code: string
  name: string
  type: string
  price: number
  unit: string
  description: string
  categoryId?: number
  taxes: ProductTaxRef[]
  exemptionCode?: string
  retentionType?: string
  trackStock: boolean
  minStockLevel: number
  active: boolean
  quantity: number
  lowStock: boolean
  createdAt: string
}

export interface ListProductsParams extends PageParams {
  q?: string
  categoryId?: number
  activeOnly?: boolean
}

export interface StockMovementRequest {
  type: 'in' | 'out' | 'adjustment'
  /** Código do armazém; sem ele, o da filial do pedido. */
  warehouse?: string
  quantity: number
  reason: string
}

/** O stock de um produto depois de um movimento. */
export interface StockLevel {
  code: string
  name: string
  type: string
  trackStock: boolean
  unit: string
  quantity: number
}

export interface CompanyTax {
  /** O `taxId` que os produtos usam. */
  id: number
  name: string
  code: string
  type: string
  countryRegion: string
  percentage: number
  withholding: boolean
  description: string
  system: boolean
  active: boolean
}

export interface ExemptionReason {
  code: string
  name: string
  legalBasis: string
}

export interface Category {
  id: number
  code: string
  description: string
}

// ---------------------------------------------------------------- SAF-T

export type SaftExportStatus = Open<'REQUESTED' | 'RUNNING' | 'READY' | 'FAILED'>

export interface SaftExport {
  id: number
  from: string
  to: string
  status: SaftExportStatus
  documents?: number
  sizeBytes?: number
  sha256?: string
  error?: string
  requestedBy: string
  createdAt: string
  finishedAt?: string
}

// ---------------------------------------------------------------- conta

/** `GET /api/v1/me`: com uma chave, `subject` é `apikey:<id>` e `grants` as permissões da chave. */
export interface Me {
  subject: string
  grants: Record<string, unknown>
  user?: Record<string, unknown>
}

export interface Company {
  name: string
  nif: string
  address: string
  city: string
  phone: string
  email: string
  eInvoicing: boolean
  ivaRegime: string
  establishmentNumber: string
  defaultPaymentTermsDays: number
  exemptActivity: boolean
  [extra: string]: unknown
}

// ---------------------------------------------------------------- webhooks

export type WebhookEventType = Open<
  | 'document.issued'
  | 'document.cancelled'
  | 'document.credited'
  | 'document.rectified'
  | 'document.agt.validated'
  | 'document.agt.rejected'
  | 'document.agt.cancel_rejected'
  | 'ping'
>

export interface WebhookEvent<D = Record<string, unknown>> {
  /** `evt_...`: igual em todas as repetições (use-o para ignorar duplicados). */
  id: string
  type: WebhookEventType
  createdAt: string
  /** A empresa (na sandbox, o identificador da sandbox). */
  tenant: string
  /** `data.branch`: a filial do documento ou do movimento (desde a API v1.2.0). */
  data: D & { branch?: WebhookBranch }
}

/** A filial num evento de webhook. */
export interface WebhookBranch {
  id: number
  code: string
  name: string
}

/** O `data` de `document.issued`. */
export interface DocumentIssuedData {
  documentId: number
  documentNo: string
  documentType: DocumentType
  customerTaxId: string
  grossTotal: string
}

// ---------------------------------------------------------------- erros

/** Documento de erro RFC 9457. */
export interface Problem {
  type: string
  title: string
  status: number
  detail?: string
  instance?: string
  field?: string
  errors?: Record<string, string>
  metric?: string
  limit?: number
  [extra: string]: unknown
}

/** Uma filial (estabelecimento) da empresa. */
export interface Branch {
  code: string
  name: string
  address?: string
  city?: string
  phone?: string
  /** O número de estabelecimento que a AGT atribuiu. */
  agtEstablishmentNumber?: string
  headOffice: boolean
  active: boolean
  warehouseCode: string
}

export interface BranchInput {
  name: string
  address?: string
  city?: string
  phone?: string
  agtEstablishmentNumber?: string
}

/** O stock de um produto num armazém (`GET /api/v1/products/{code}/levels`). */
export interface WarehouseLevel {
  warehouse: string
  branch: string
  branchName: string
  headOffice: boolean
  quantity: number
}

export interface StockTransferRequest {
  /** Filial de origem; sem ela, a filial do pedido. */
  from?: string
  to: string
  /** Início do transporte (ISO 8601); por omissão, agora. */
  movementStart?: string
  lines: Array<{ productCode: string; quantity: number }>
}

export interface StockTransfer {
  documentId: number
  documentNo: string
  from: string
  to: string
  movementStart: string
  value: number
}

// ---------------------------------------------------------------- regime, tipos e pré-visualização

/** O regime de IVA da empresa. */
export type IvaRegime = Open<'geral' | 'simplificado' | 'exclusao'>

/** Um tipo de documento e se esta empresa o pode emitir agora (`GET /api/v1/documents/types`): os ecrãs tiram daqui as escolhas. */
export interface DocumentTypeInfo {
  /** Ex.: `FT`. */
  code: string
  /** Ex.: `Factura`. */
  title: string
  /** `true` se a empresa o pode emitir agora com `documents.issue`. */
  open: boolean
  /** Porque não está aberto (quando `open` é `false`). */
  closedReason: string | null
  /** Exige um cliente com NIF. */
  requiresIdentifiedCustomer: boolean
  /** Pago no ato (leva `payment`). */
  paidAtIssue: boolean
  /** Fica em dívida e é liquidado por recibo. */
  settledByReceipt: boolean
  /** Pode ser anulado por nota de crédito. */
  creditable: boolean
  /** Mexe no stock. */
  movesStock: boolean
}

/** O pedido de `documents.preview`: as linhas e o cliente, como em `documents.issue`. */
export interface PreviewDocumentRequest {
  clientId?: number
  customer?: IssueDocumentRequest['customer']
  lines: DocumentLineInput[]
  settlementAmount?: number
}

/** Uma linha tal como a API a emitiria. */
export interface PreviewLine {
  lineNumber: number
  discountAmount: number
  netTotal: number
  taxTotal: number
  retentionAmount: number
  grossTotal: number
  ivaPercentage: number | null
  exemptionCode: string | null
}

/** Os totais que a API emitiria (nada é gravado). */
export interface DocumentPreview {
  lines: PreviewLine[]
  totals: { subtotal: number; totalDiscount: number; netTotal: number; taxPayable: number; grossTotal: number; retention: number; payable: number }
}

/** Uma verba do Imposto de Selo aceite pela AGT e a sua taxa. */
export interface StampVerba {
  /** Ex.: `23.3`. */
  verba: string
  percentage: number
}
