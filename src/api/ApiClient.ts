import { type APIRequestContext, type APIResponse } from '@playwright/test';

export type ResponseRecord = { status: number; method: string; url: string; ms: number };
export type ResponseRecorder = (record: ResponseRecord) => void;

type Headers = Record<string, string>;
type RequestOptions = { headers?: Headers; data?: unknown };

export class ApiClient {
  constructor(
    protected readonly request: APIRequestContext,
    private readonly recorder: ResponseRecorder = () => undefined,
  ) {}

  protected async send(method: 'GET' | 'POST', url: string, options: RequestOptions = {}): Promise<APIResponse> {
    const startedAt = Date.now();
    const response = await this.request.fetch(url, { method, ...options });
    this.recorder({ status: response.status(), method, url: response.url(), ms: Date.now() - startedAt });
    return response;
  }

  protected async get(url: string, headers?: Headers): Promise<APIResponse> {
    const response = await this.send('GET', url, { headers });
    return response.status() >= 500 ? this.send('GET', url, { headers }) : response;
  }

  protected async getJson<T>(url: string, headers?: Headers): Promise<{ body: T; headers: Headers }> {
    const response = await this.get(url, headers);
    if (!response.ok()) {
      throw new Error(`GET ${url}: HTTP ${response.status()} ${(await response.text()).slice(0, 200)}`);
    }
    return { body: (await response.json()) as T, headers: response.headers() };
  }
}
