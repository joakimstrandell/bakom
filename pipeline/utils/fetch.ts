/** HTTP fetch with retry, rate-limit handling, and timeout. */

import { AsyncLocalStorage } from "async_hooks";

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export interface FetchOptions extends RequestInit {
  timeout?: number;
  allowStatus?: number[];
}

/** The server answered, but with a status we can't use. */
export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly url: string
  ) {
    super(`HTTP ${status} for ${url}`);
    this.name = "HttpError";
  }
}

/** The site answered with a bot check instead of the page. These often come
 *  with a success status, so without this they look like an empty page. */
export class BotCheckError extends Error {
  constructor(readonly url: string) {
    super(`Blocked by the site's bot protection: ${url}`);
    this.name = "BotCheckError";
  }
}

function isBotCheck(res: Response): boolean {
  return (
    res.headers.has("x-amzn-waf-action") || // AWS
    res.headers.get("cf-mitigated") === "challenge" // Cloudflare
  );
}

// ─── Deadline ───────────────────────────────────────────────────

const deadline = new AsyncLocalStorage<AbortSignal>();

/**
 * Run `task` with a time limit. When time is up the returned promise rejects,
 * and every later `fetchWithRetry` inside the task fails at once, so abandoned
 * work stops hitting the network.
 */
export async function withDeadline<T>(ms: number, task: () => Promise<T>): Promise<T> {
  const controller = new AbortController();
  let timer: NodeJS.Timeout | undefined;
  const expired = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      const error = new Error(`Stopped after ${Math.round(ms / 60000)} min time limit`);
      controller.abort(error);
      reject(error);
    }, ms);
  });

  try {
    return await Promise.race([deadline.run(controller.signal, task), expired]);
  } finally {
    clearTimeout(timer);
  }
}

// ─── Fetch ──────────────────────────────────────────────────────

const RETRY_DELAY_MS = 3000;
const RATE_LIMIT_DELAY_MS = 5000;
const MAX_RETRY_AFTER_MS = 60000;

/** Statuses where asking again can help. Other 4xx answers are final. */
function isRetryable(status: number): boolean {
  return status >= 500 || status === 408 || status === 425 || status === 429;
}

function rateLimitDelay(res: Response, attempt: number): number {
  const seconds = Number(res.headers.get("retry-after"));
  if (seconds > 0) return Math.min(seconds * 1000, MAX_RETRY_AFTER_MS);
  return (attempt + 1) * RATE_LIMIT_DELAY_MS;
}

/**
 * Read the whole body now, while the timeout and retries still apply. Without
 * this, a server that stalls halfway through a page would hang the caller.
 */
async function bufferBody(res: Response): Promise<Response> {
  const body = await res.arrayBuffer();
  const buffered = new Response(body.byteLength > 0 ? body : null, {
    status: res.status,
    statusText: res.statusText,
    headers: res.headers,
  });
  // `new Response` drops these; callers use them to notice redirects
  Object.defineProperty(buffered, "url", { value: res.url });
  Object.defineProperty(buffered, "redirected", { value: res.redirected });
  return buffered;
}

export async function fetchWithRetry(
  url: string,
  options?: FetchOptions,
  retries = 3
): Promise<Response> {
  const { timeout = 30000, allowStatus, ...init } = options ?? {};
  const runSignal = deadline.getStore();
  let lastError: Error = new Error(`Failed to fetch ${url}`);

  for (let i = 0; i <= retries; i++) {
    runSignal?.throwIfAborted();

    let delay = RETRY_DELAY_MS;
    const timeoutSignal = AbortSignal.timeout(timeout);

    try {
      const res = await fetch(url, {
        ...init,
        signal: runSignal ? AbortSignal.any([timeoutSignal, runSignal]) : timeoutSignal,
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
          Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
          "Accept-Language": "sv-SE,sv;q=0.9,en;q=0.8",
          ...init.headers,
        },
      });

      if (isBotCheck(res)) throw new BotCheckError(url);
      if (res.ok || allowStatus?.includes(res.status)) {
        return await bufferBody(res);
      }

      lastError = new HttpError(res.status, url);
      if (res.status === 429) delay = rateLimitDelay(res, i);
    } catch (err) {
      if (err instanceof BotCheckError) throw err;
      runSignal?.throwIfAborted();
      lastError = timeoutSignal.aborted
        ? new Error(`Request timed out after ${timeout}ms: ${url}`)
        : describeNetworkError(err, url);
    }

    if (lastError instanceof HttpError && !isRetryable(lastError.status)) {
      throw lastError;
    }
    if (i < retries) {
      console.log(`  Retry ${i + 1} in ${delay / 1000}s: ${lastError.message}`);
      await sleep(delay);
    }
  }
  throw lastError;
}

/** Node reports every network problem as "fetch failed"; dig out the cause. */
function describeNetworkError(err: unknown, url: string): Error {
  const cause = err instanceof Error && err.cause instanceof Error ? err.cause : err;
  const message = cause instanceof Error ? cause.message : String(cause);
  return new Error(`${message || "Network error"}: ${url}`, { cause: err });
}
