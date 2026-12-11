import type { HttpClient, RequestOptions } from '../http.js'
import { idempotencyKey } from '../http.js'
import type { Branch, BranchInput, StockTransfer, StockTransferRequest } from '../types.js'

const seg = (v: number | string) => encodeURIComponent(String(v))

/** Filiais (estabelecimentos) da empresa. A Sede (`SEDE`) existe sempre. */
export class Branches {
  constructor(private readonly http: HttpClient) {}

  /** Todas as filiais, a Sede primeiro. */
  async list(options?: RequestOptions): Promise<Branch[]> {
    return (await this.http.request<Branch[]>({ method: 'GET', path: '/api/v1/branches' }, options)).data
  }

  /** As filiais em que esta chave (ou pessoa) pode trabalhar: `GET /branches/mine`. Numa filial fora desta lista a API responde 403. */
  async mine(options?: RequestOptions): Promise<Branch[]> {
    return (await this.http.request<Branch[]>({ method: 'GET', path: '/api/v1/branches/mine' }, options)).data
  }

  async get(code: string, options?: RequestOptions): Promise<Branch> {
    return (await this.http.request<Branch>({ method: 'GET', path: `/api/v1/branches/${seg(code)}` }, options)).data
  }

  /** Abre uma filial (conta para o limite de filiais do plano: `402` `metric: branches`). Permissão `settings.manage`. */
  async create(body: BranchInput & { code: string }, options?: RequestOptions): Promise<Branch> {
    return (await this.http.request<Branch>({ method: 'POST', path: '/api/v1/branches', body }, options)).data
  }

  async update(code: string, body: BranchInput, options?: RequestOptions): Promise<Branch> {
    return (await this.http.request<Branch>({ method: 'PUT', path: `/api/v1/branches/${seg(code)}`, body }, options)).data
  }

  /** Fecha (só sem stock no armazém) ou volta a abrir uma filial. Nunca se apaga. */
  async setActive(code: string, active: boolean, options?: RequestOptions): Promise<Branch> {
    return (await this.http.request<Branch>({ method: 'PUT', path: `/api/v1/branches/${seg(code)}/active`, body: { active } }, options)).data
  }
}

/** Transferências de stock entre filiais (emitem uma Guia de Transporte, GT). */
export class Stock {
  constructor(private readonly http: HttpClient) {}

  /** Envia mercadoria de uma filial para outra. Sem `from`, sai da filial do pedido (`branch`). Permissão `stock.adjust`. */
  async transfer(body: StockTransferRequest, options: RequestOptions = {}): Promise<StockTransfer> {
    const o = { ...options, idempotencyKey: options.idempotencyKey ?? idempotencyKey() }
    return (await this.http.request<StockTransfer>({ method: 'POST', path: '/api/v1/stock/transfers', body }, o)).data
  }
}
