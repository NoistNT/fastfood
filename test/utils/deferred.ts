export function deferred<T = void>() {
  let resolve!: (value: T | PromiseLike<T>) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

/**
 * Promise-like query result that counts `then` subscriptions so tests can
 * assert queries start concurrently before any is awaited.
 */
export function lazyDeferred<T>() {
  let resolve!: (value: T) => void;
  let subscriptions = 0;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return {
    then<TResult1 = T, TResult2 = never>(
      onfulfilled?: ((value: T) => TResult1 | PromiseLike<TResult1>) | null,
      onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null
    ) {
      subscriptions += 1;
      return promise.then(onfulfilled, onrejected);
    },
    resolve,
    get subscriptions() {
      return subscriptions;
    },
  };
}
