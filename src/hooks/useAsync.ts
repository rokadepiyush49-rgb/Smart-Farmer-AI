import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Generic loading / error / data state for a promise-returning function.
 *
 * Every remote integration in the app goes through this, so that loading and
 * failure are handled the same way on every screen instead of ad hoc per fetch.
 */

export type AsyncState<T> = {
  data: T | null;
  error: Error | null;
  /** True only on the first load — a refresh keeps the previous data visible. */
  loading: boolean;
  refreshing: boolean;
  reload: () => void;
};

export function useAsync<T>(
  task: (signal: AbortSignal) => Promise<T>,
  deps: readonly unknown[] = [],
): AsyncState<T> {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [nonce, setNonce] = useState(0);

  // Held in a ref so a caller passing an inline arrow does not restart the
  // request on every render.
  const taskRef = useRef(task);
  taskRef.current = task;

  const hasData = useRef(false);

  useEffect(() => {
    const controller = new AbortController();

    if (hasData.current) setRefreshing(true);
    else setLoading(true);
    setError(null);

    taskRef
      .current(controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return;
        hasData.current = true;
        setData(result);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setError(err instanceof Error ? err : new Error(String(err)));
      })
      .finally(() => {
        if (controller.signal.aborted) return;
        setLoading(false);
        setRefreshing(false);
      });

    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, nonce]);

  const reload = useCallback(() => setNonce((n) => n + 1), []);

  return { data, error, loading, refreshing, reload };
}
