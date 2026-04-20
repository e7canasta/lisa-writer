import type { IKnowledgeAdapter } from './IKnowledgeAdapter';
import type {
  ClauseLibraryEntry,
  ClauseQuery,
  ContractSnapshot,
  DraftingContext,
  PlaybookRule,
  TemplateDescriptor,
} from './types';

export interface RestKnowledgeAdapterOptions {
  baseUrl: string;
  headers?: HeadersInit;
  cacheTtlMs?: number;
  fetchImpl?: typeof fetch;
}

export class RestKnowledgeAdapter implements IKnowledgeAdapter {
  private readonly cache = new Map<string, { expiresAt: number; value: unknown }>();
  private readonly cacheTtlMs: number;
  private readonly fetchImpl: typeof fetch;

  constructor(private readonly options: RestKnowledgeAdapterOptions) {
    this.cacheTtlMs = options.cacheTtlMs ?? 5 * 60 * 1000;
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  async searchClauses(query: ClauseQuery): Promise<ClauseLibraryEntry[]> {
    const params = new URLSearchParams();
    Object.entries(query).forEach(([key, value]) => {
      if (value != null && value !== '') {
        params.set(key, String(value));
      }
    });
    return this.getJson<ClauseLibraryEntry[]>(`/clauses?${params.toString()}`);
  }

  async getClause(id: string, version?: string): Promise<ClauseLibraryEntry | null> {
    return this.getJson<ClauseLibraryEntry | null>(
      `/clauses/${encodeURIComponent(id)}${version ? `?version=${encodeURIComponent(version)}` : ''}`
    );
  }

  async getPlaybookRules(context: DraftingContext): Promise<PlaybookRule[]> {
    return this.postJson<PlaybookRule[]>('/playbook/rules', context);
  }

  async getParentContract(id: string): Promise<ContractSnapshot | null> {
    return this.getJson<ContractSnapshot | null>(`/contracts/${encodeURIComponent(id)}`);
  }

  async resolveTemplate(contractType: DraftingContext['contractType']): Promise<TemplateDescriptor | null> {
    const result = await this.getJson<{ id: string; label: string; base64: string } | null>(
      `/templates/${encodeURIComponent(contractType)}`
    );

    if (!result) return null;

    const binary = Uint8Array.from(atob(result.base64), (char) => char.charCodeAt(0)).buffer;
    return {
      id: result.id,
      label: result.label,
      contractType,
      buffer: binary,
    };
  }

  private async getJson<T>(path: string): Promise<T> {
    const cacheKey = `GET:${path}`;
    const cached = this.cache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.value as T;
    }

    const response = await this.fetchImpl(`${this.options.baseUrl}${path}`, {
      headers: this.options.headers,
    });
    if (!response.ok) {
      throw new Error(`Knowledge adapter request failed: ${response.status} ${response.statusText}`);
    }

    const json = (await response.json()) as T;
    this.cache.set(cacheKey, { expiresAt: Date.now() + this.cacheTtlMs, value: json });
    return json;
  }

  private async postJson<T>(path: string, body: unknown): Promise<T> {
    const response = await this.fetchImpl(`${this.options.baseUrl}${path}`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        ...(this.options.headers ?? {}),
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      throw new Error(`Knowledge adapter request failed: ${response.status} ${response.statusText}`);
    }

    return (await response.json()) as T;
  }
}
