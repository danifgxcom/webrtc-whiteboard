/**
 * Throttle using requestAnimationFrame for smooth 60fps updates
 */
export function throttleRAF<T extends (...args: any[]) => void>(
  callback: T
): (...args: Parameters<T>) => void {
  let rafId: number | null = null;
  let latestArgs: Parameters<T> | null = null;

  return (...args: Parameters<T>) => {
    latestArgs = args;

    if (rafId === null) {
      rafId = requestAnimationFrame(() => {
        if (latestArgs) {
          callback(...latestArgs);
        }
        rafId = null;
        latestArgs = null;
      });
    }
  };
}

/**
 * Debounce - delays execution until after wait milliseconds
 */
export function debounce<T extends (...args: any[]) => void>(
  callback: T,
  wait: number
): (...args: Parameters<T>) => void {
  let timeoutId: NodeJS.Timeout | null = null;

  return (...args: Parameters<T>) => {
    if (timeoutId) {
      clearTimeout(timeoutId);
    }
    timeoutId = setTimeout(() => {
      callback(...args);
      timeoutId = null;
    }, wait);
  };
}

/**
 * Batch array operations - accumulates items and flushes periodically
 */
export function batchProcessor<T>(
  onFlush: (items: T[]) => void,
  interval: number = 16
) {
  let batch: T[] = [];
  let timerId: NodeJS.Timeout | null = null;

  const flush = () => {
    if (batch.length > 0) {
      onFlush([...batch]);
      batch = [];
    }
    timerId = null;
  };

  const add = (item: T) => {
    batch.push(item);

    if (!timerId) {
      timerId = setTimeout(flush, interval);
    }
  };

  const clear = () => {
    if (timerId) {
      clearTimeout(timerId);
      timerId = null;
    }
    batch = [];
  };

  return { add, flush, clear };
}
