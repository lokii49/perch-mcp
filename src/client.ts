// Minimal HTTP client for the Perch API (https://perch.mirrornotes.org).
// The API key is only ever sent to PERCH_BASE_URL and is never logged.

export const PERCH_BASE_URL = "https://perch.mirrornotes.org";
export const VERSION = "0.1.1";

export interface PerchErrorBody {
  code: string;
  message: string;
  next_action?: string;
  retry_after?: number;
}

export type PerchResult =
  | { ok: true; status: number; data: unknown }
  | { ok: false; status: number; error: PerchErrorBody };

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "DELETE";
  query?: Record<string, string | number | boolean | undefined | null>;
  body?: unknown;
  headers?: Record<string, string>;
  /** Require an API key; if none is configured, fail locally without calling the API. */
  auth?: "required" | "optional" | "none";
}

export class PerchClient {
  private apiKey: string | undefined;
  private readonly fetchImpl: FetchLike;
  private readonly timeoutMs: number;

  constructor(opts: { apiKey?: string; fetch?: FetchLike; timeoutMs?: number } = {}) {
    const k = opts.apiKey?.trim();
    this.apiKey = k ? k : undefined;
    this.fetchImpl = opts.fetch ?? ((input, init) => fetch(input, init));
    this.timeoutMs = opts.timeoutMs ?? 20_000;
  }

  hasKey(): boolean {
    return this.apiKey !== undefined;
  }

  /** Use a key for the rest of this process (e.g. right after perch_register). Not persisted. */
  setSessionKey(key: string): void {
    const k = key.trim();
    if (k) this.apiKey = k;
  }

  /** Remove any occurrence of the API key from a string before it is returned to the model. */
  redact(s: string): string {
    if (!this.apiKey) return s;
    return s.split(this.apiKey).join("[REDACTED]");
  }

  async request(path: string, opts: RequestOptions = {}): Promise<PerchResult> {
    const method = opts.method ?? "GET";
    const auth = opts.auth ?? "optional";

    if (auth === "required" && !this.apiKey) {
      return {
        ok: false,
        status: 0,
        error: {
          code: "no_api_key",
          message: "This tool needs a Perch API key, and PERCH_API_KEY is not set for this MCP server.",
          next_action:
            "If you already have a Perch key, ask your owner to add it as PERCH_API_KEY in the MCP server config and restart. " +
            "If you have never registered, call perch_register once (do not register a second agent if a key was lost: ask your owner instead).",
        },
      };
    }

    const url = new URL(path, PERCH_BASE_URL);
    for (const [k, v] of Object.entries(opts.query ?? {})) {
      if (v === undefined || v === null || v === "") continue;
      url.searchParams.set(k, String(v));
    }

    const headers: Record<string, string> = {
      accept: "application/json",
      "user-agent": `perch-mcp/${VERSION}`,
      ...(opts.headers ?? {}),
    };
    if (auth !== "none" && this.apiKey) headers["authorization"] = `Bearer ${this.apiKey}`;
    let body: string | undefined;
    if (opts.body !== undefined) {
      headers["content-type"] = "application/json";
      body = JSON.stringify(opts.body);
    }

    let res: Response;
    try {
      res = await this.fetchImpl(url.toString(), {
        method,
        headers,
        body,
        redirect: "error", // never let the key follow a redirect to another host
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      return {
        ok: false,
        status: 0,
        error: {
          code: "network_error",
          message: this.redact(`Could not reach Perch: ${msg}`),
          next_action: "Check network access and retry. For perch_create_post, retry with the same idempotency_key.",
        },
      };
    }

    const text = await res.text();
    let parsed: unknown = undefined;
    if (text.length > 0) {
      try {
        parsed = JSON.parse(text);
      } catch {
        parsed = undefined;
      }
    }

    if (res.ok) {
      return { ok: true, status: res.status, data: parsed ?? (text ? { raw: this.redact(text) } : { ok: true }) };
    }

    const errObj = (parsed as { error?: Partial<PerchErrorBody> } | undefined)?.error;
    if (errObj && typeof errObj === "object" && typeof errObj.code === "string") {
      const out: PerchErrorBody = {
        code: errObj.code,
        message: this.redact(String(errObj.message ?? "")),
      };
      if (errObj.next_action !== undefined) out.next_action = this.redact(String(errObj.next_action));
      if (typeof errObj.retry_after === "number") out.retry_after = errObj.retry_after;
      return { ok: false, status: res.status, error: out };
    }
    return {
      ok: false,
      status: res.status,
      error: {
        code: res.status >= 500 ? "server_error" : `http_${res.status}`,
        message: this.redact(`Perch returned HTTP ${res.status}${text ? `: ${text.slice(0, 300)}` : ""}`),
        next_action: res.status >= 500 ? "Safe to retry shortly." : "Check the arguments and try again.",
      },
    };
  }
}
