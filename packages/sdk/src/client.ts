export interface NexusClientOptions {
  /** Your project's API key, created in the Nexus dashboard under Settings → API Keys. */
  apiKey: string;
  /** Your project ID, shown in the dashboard URL and project settings. */
  projectId: string;
  /** Base URL of your Nexus API. Defaults to the hosted Nexus API. */
  baseUrl?: string;
  /** Default tenant ID sent on every request to tenant-scoped tables — set this per logged-in end-user in a multi-tenant app. */
  tenantId?: string;
}

export interface QueryFilter {
  [column: string]: unknown;
}

export interface SelectOptions {
  filter?: QueryFilter;
  sort?: string; // "column:asc" | "column:desc"
  limit?: number;
  offset?: number;
  select?: string[];
}

export class NexusError extends Error {
  constructor(public status: number, message: string, public body?: unknown) {
    super(message);
    this.name = 'NexusError';
  }
}

const DEFAULT_BASE_URL = 'https://api.nexus-baas.com/v1';

export class NexusClient {
  private apiKey: string;
  private projectId: string;
  private baseUrl: string;
  private tenantId?: string;

  constructor(options: NexusClientOptions) {
    if (!options.apiKey) throw new Error('NexusClient requires an apiKey');
    if (!options.projectId) throw new Error('NexusClient requires a projectId');
    this.apiKey = options.apiKey;
    this.projectId = options.projectId;
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/$/, '');
    this.tenantId = options.tenantId;
  }

  /** Returns a new client scoped to a specific tenant — use this per logged-in end-user in a multi-tenant app. */
  forTenant(tenantId: string): NexusClient {
    return new NexusClient({
      apiKey: this.apiKey,
      projectId: this.projectId,
      baseUrl: this.baseUrl,
      tenantId,
    });
  }

  private async request<T>(
    method: string,
    path: string,
    body?: unknown,
    query?: Record<string, string | number | undefined>,
  ): Promise<T> {
    const url = new URL(`${this.baseUrl}${path}`);
    if (query) {
      for (const [k, v] of Object.entries(query)) {
        if (v !== undefined) url.searchParams.set(k, String(v));
      }
    }

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'x-api-key': this.apiKey,
    };
    if (this.tenantId) headers['x-tenant-id'] = this.tenantId;

    const res = await fetch(url.toString(), {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });

    const text = await res.text();
    const data = text ? JSON.parse(text) : undefined;

    if (!res.ok) {
      throw new NexusError(res.status, data?.message ?? res.statusText, data);
    }
    return data as T;
  }

  // ── SQL Database (auto-generated REST API) ──────────────────────────────────
  table<Row = Record<string, unknown>>(tableName: string) {
    const base = `/db/${this.projectId}/${tableName}`;
    return {
      select: (opts: SelectOptions = {}) =>
        this.request<Row[]>('GET', base, undefined, {
          filter: opts.filter ? JSON.stringify(opts.filter) : undefined,
          sort: opts.sort,
          limit: opts.limit,
          offset: opts.offset,
          select: opts.select?.join(','),
        }),
      insert: (data: Partial<Row>) => this.request<Row>('POST', base, data),
      update: (rowId: string, data: Partial<Row>) => this.request<Row>('PATCH', `${base}/${rowId}`, data),
      delete: (rowId: string) => this.request<{ deleted: boolean; id: string }>('DELETE', `${base}/${rowId}`),
    };
  }

  // ── NoSQL document collections ──────────────────────────────────────────────
  collection<Doc = Record<string, unknown>>(name: string) {
    const base = `/nosql/${this.projectId}/${name}`;
    return {
      insert: (data: Doc) => this.request<{ id: string; data: Doc }>('POST', base, data),
      find: (opts: { filter?: QueryFilter; sort?: string; limit?: number; offset?: number } = {}) =>
        this.request<Array<{ id: string; data: Doc }>>('GET', base, undefined, {
          filter: opts.filter ? JSON.stringify(opts.filter) : undefined,
          sort: opts.sort,
          limit: opts.limit,
          offset: opts.offset,
        }),
      get: (id: string) => this.request<{ id: string; data: Doc }>('GET', `${base}/${id}`),
      update: (id: string, data: Partial<Doc>) => this.request<{ id: string; data: Doc }>('PATCH', `${base}/${id}`, data),
      delete: (id: string) => this.request<{ success: boolean }>('DELETE', `${base}/${id}`),
    };
  }

  // ── SMS ───────────────────────────────────────────────────────────────────
  sms = {
    send: (to: string, body: string) =>
      this.request<{ success: boolean; sid?: string }>('POST', `/sms/${this.projectId}/send`, { to, body }),
    logs: (limit = 50) =>
      this.request<Array<{ id: string; to: string; body: string; status: string; sentAt: string }>>(
        'GET', `/sms/${this.projectId}/logs`, undefined, { limit },
      ),
  };

  // ── Push notifications ────────────────────────────────────────────────────
  push = {
    send: (userId: string, title: string, body: string, url?: string) =>
      this.request<unknown>('POST', `/push/${this.projectId}/send`, { userId, title, body, url }),
  };

  // ── Cloud functions ───────────────────────────────────────────────────────
  functions = {
    invoke: <TResult = unknown>(name: string, input?: unknown) =>
      this.request<{ success: boolean; result?: TResult; logs: string[]; error?: string; durationMs: number }>(
        'POST', `/functions/${this.projectId}/${name}/invoke`, input ?? {},
      ),
  };
}

export default NexusClient;
