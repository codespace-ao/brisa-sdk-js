import { describe, expect, it } from 'vitest'
import type { DocumentPreview, DocumentTypeInfo } from '../src/index.js'
import { Brisa } from '../src/index.js'

interface Call {
  url: string
  method: string
  headers: Record<string, string>
  body?: unknown
}

/** A fetch that answers from a script and records what it was asked. */
function mockFetch(...replies: Response[]) {
  const calls: Call[] = []
  const fn = (async (input: string | URL | globalThis.Request, init: RequestInit = {}) => {
    calls.push({
      url: String(input),
      method: init.method ?? 'GET',
      headers: Object.fromEntries(Object.entries((init.headers ?? {}) as Record<string, string>).map(([k, v]) => [k.toLowerCase(), v])),
      body: init.body ? JSON.parse(String(init.body)) : undefined,
    })
    const r = replies.shift()
    if (!r) throw new Error('unexpected call')
    return r
  }) as typeof fetch
  return { fn, calls }
}

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
const client = (fetch: typeof globalThis.fetch) => new Brisa({ apiKey: 'brk_sbxtest_abc_secret', baseUrl: 'https://api.test/', fetch, maxRetries: 0 })

describe('regime de exclusão, tipos e pré-visualização', () => {
  it('pede os tipos de documento abertos', async () => {
    const t: DocumentTypeInfo[] = [
      {
        code: 'FT',
        title: 'Factura',
        open: true,
        closedReason: null,
        requiresIdentifiedCustomer: false,
        paidAtIssue: false,
        settledByReceipt: true,
        creditable: true,
        movesStock: true,
      },
    ]
    const m = mockFetch(json(200, t))
    expect(await client(m.fn).documents.types()).toEqual(t)
    expect(m.calls[0]!).toMatchObject({ method: 'GET', url: 'https://api.test/api/v1/documents/types' })
  })

  it('pré-visualiza as linhas sem gravar (e sem Idempotency-Key)', async () => {
    const p: DocumentPreview = {
      lines: [{ lineNumber: 1, discountAmount: 0, netTotal: 100, taxTotal: 0, retentionAmount: 0, grossTotal: 100, ivaPercentage: 0, exemptionCode: 'M04' }],
      totals: { subtotal: 100, totalDiscount: 0, netTotal: 100, taxPayable: 0, grossTotal: 100, retention: 0, payable: 100 },
    }
    const m = mockFetch(json(200, p))
    const body = { lines: [{ description: 'Serviço', quantity: 1, unitPrice: 100 }] } as never
    expect((await client(m.fn).documents.preview(body)).lines[0]!.exemptionCode).toBe('M04')
    expect(m.calls[0]!).toMatchObject({ method: 'POST', url: 'https://api.test/api/v1/documents/preview', body })
    expect(m.calls[0]!.headers['idempotency-key']).toBeUndefined()
  })

  it('lista as verbas do Imposto de Selo', async () => {
    const m = mockFetch(json(200, [{ verba: '23.3', percentage: 1 }]))
    expect(await client(m.fn).catalog.stampVerbas()).toEqual([{ verba: '23.3', percentage: 1 }])
    expect(m.calls[0]!.url).toBe('https://api.test/api/v1/catalog/stamp-verbas')
  })
})
