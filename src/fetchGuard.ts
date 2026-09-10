/**
 * Global Fetch Compatibility Guard
 *
 * In certain sandboxed iframe environments, `window.fetch` or `Window.prototype.fetch`
 * is configured as a getter without a setter, causing strict-mode scripts and polyfills
 * attempting `window.fetch = ...` to throw:
 * "TypeError: Cannot set property fetch of #<Window> which has only a getter"
 *
 * This utility establishes both a getter and setter on `window` and `Window.prototype`.
 */
(function initializeFetchGuard() {
  if (typeof window === 'undefined') return;

  try {
    const rawFetch = window.fetch;
    const boundFetch = rawFetch ? rawFetch.bind(window) : undefined;
    let currentFetch = boundFetch;

    Object.defineProperty(window, 'fetch', {
      get() {
        return currentFetch;
      },
      set(fn: typeof fetch) {
        currentFetch = fn;
      },
      configurable: true,
      enumerable: true,
    });

    if (typeof Window !== 'undefined' && Window.prototype) {
      try {
        Object.defineProperty(Window.prototype, 'fetch', {
          get() {
            return currentFetch;
          },
          set(fn: typeof fetch) {
            currentFetch = fn;
          },
          configurable: true,
          enumerable: true,
        });
      } catch {
        // Window.prototype might be sealed in some environments
      }
    }

    // Suppress benign ResizeObserver loop limit/notification warnings
    window.addEventListener('error', (event) => {
      if (
        event &&
        event.message &&
        (event.message.includes('ResizeObserver loop completed with undelivered notifications') ||
         event.message.includes('ResizeObserver loop limit exceeded'))
      ) {
        event.stopImmediatePropagation();
        event.preventDefault();
        return true;
      }
    }, true);
  } catch {
    // Non-blocking fallback
  }
})();

export {};
