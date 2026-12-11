/**
 * Minimal fetch wrapper shared by every service in the app.
 *
 * Exists so that timeouts, abort handling and error shape are decided once
 * rather than re-invented per integration.
 */

export class HttpError extends Error {
  constructor(
    message: string,
    readonly status?: number,
    readonly cause?: unknown,
  ) {
    super(message);
    this.name = "HttpError";
  }
}

const DEFAULT_TIMEOUT_MS = 10_000;

export async function getJson<T>(
  url: string,
  { timeoutMs = DEFAULT_TIMEOUT_MS, signal }: { timeoutMs?: number; signal?: AbortSignal } = {},
): Promise<T> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);

  // Abort if either the caller or our own timeout fires.
  const onCallerAbort = () => controller.abort();
  signal?.addEventListener("abort", onCallerAbort);

  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: "application/json" },
    });

    if (!response.ok) {
      throw new HttpError(
        `Request failed with status ${response.status}`,
        response.status,
      );
    }

    return (await response.json()) as T;
  } catch (error) {
    if (error instanceof HttpError) throw error;

    // A caller-driven abort is a cancellation, not a failure — let it through
    // untouched so the hook can ignore it.
    if (signal?.aborted) throw error;

    if (error instanceof DOMException && error.name === "AbortError") {
      throw new HttpError("The request timed out. Check your connection.", undefined, error);
    }

    throw new HttpError("Could not reach the server. Check your connection.", undefined, error);
  } finally {
    window.clearTimeout(timer);
    signal?.removeEventListener("abort", onCallerAbort);
  }
}
