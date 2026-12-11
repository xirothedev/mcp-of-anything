import type { QuickJSWASMModule, QuickJSHandle } from 'quickjs-emscripten-core';

export type ToolDispatcher = (name: string, args: unknown[]) => Promise<unknown>;

export interface SandboxOptions {
  memoryLimitBytes?: number;
  maxStackSizeBytes?: number;
  wallDeadlineMs?: number;
  maxToolCalls?: number;
}

function message(value: unknown): string {
  if (value instanceof Error) return value.message;
  if (typeof value === 'object' && value !== null && 'message' in value) {
    return typeof value.message === 'string' ? value.message : JSON.stringify(value.message);
  }
  return String(value);
}

const BOOTSTRAP = [
  '(function () {',
  '  globalThis.tools = new Proxy({}, {',
  '    get: function (_target, name) {',
  '      return function () {',
  '        var args = Array.prototype.slice.call(arguments);',
  '        return __call(String(name), JSON.stringify(args)).then(function (raw) {',
  '          var value = JSON.parse(raw);',
  '          if (value && value.error) throw new Error(value.error);',
  '          return value.ok;',
  '        });',
  '      };',
  '    }',
  '  });',
  '})()',
].join('\n');

export function createSandbox(QuickJS: QuickJSWASMModule, options: SandboxOptions = {}) {
  const memoryLimitBytes = options.memoryLimitBytes ?? 32 * 1024 * 1024;
  const maxStackSizeBytes = options.maxStackSizeBytes ?? 512 * 1024;
  const wallDeadlineMs = options.wallDeadlineMs ?? 1000;
  const maxToolCalls = options.maxToolCalls ?? 50;

  return async function runUntrusted(code: string, dispatch: ToolDispatcher): Promise<unknown> {
    const runtime = QuickJS.newRuntime();
    runtime.setMemoryLimit(memoryLimitBytes);
    runtime.setMaxStackSize(maxStackSizeBytes);
    const deadline = Date.now() + wallDeadlineMs;
    runtime.setInterruptHandler(() => Date.now() > deadline);
    const context = runtime.newContext();
    let disposed = false;
    try {
      const jobs: Array<() => void> = [];
      let calls = 0;
      const call = context.newFunction('__call', (nameHandle, argsHandle) => {
        const deferred = context.newPromise();
        const name = context.getString(nameHandle);
        const args: unknown = JSON.parse(context.getString(argsHandle));
        calls += 1;
        if (calls > maxToolCalls) {
          jobs.push(() =>
            deferred.resolve(
              context.newString(JSON.stringify({ error: 'tool call limit exceeded' })),
            ),
          );
          return deferred.handle;
        }
        Promise.resolve()
          .then(() => dispatch(name, Array.isArray(args) ? args : [args]))
          .then(
            (value) => {
              if (!disposed) {
                jobs.push(() => deferred.resolve(context.newString(JSON.stringify({ ok: value }))));
              }
            },
            (error: unknown) => {
              if (!disposed) {
                jobs.push(() =>
                  deferred.resolve(context.newString(JSON.stringify({ error: message(error) }))),
                );
              }
            },
          );
        return deferred.handle;
      });
      context.setProp(context.global, '__call', call);
      call.dispose();

      context.unwrapResult(context.evalCode(BOOTSTRAP)).dispose();

      const wrapped = '(async function () {\n' + code + '\n})()';
      const promiseHandle = context.unwrapResult(context.evalCode(wrapped));

      type PromiseResult = Awaited<ReturnType<typeof context.resolvePromise>>;
      type Outcome =
        | { kind: 'tick' }
        | { kind: 'settled'; value: PromiseResult }
        | { kind: 'failed'; error: unknown };
      const native = context.resolvePromise(promiseHandle).then(
        (value): Outcome => ({ kind: 'settled', value }),
        (error: unknown): Outcome => ({ kind: 'failed', error }),
      );
      let outcome: Outcome = { kind: 'tick' };
      while (outcome.kind === 'tick') {
        while (jobs.length > 0) {
          const job = jobs.shift();
          job?.();
        }
        const pending = runtime.executePendingJobs();
        if (pending && 'error' in pending && pending.error) {
          const dumped: QuickJSHandle = pending.error;
          const text = message(context.dump(dumped));
          dumped.dispose();
          throw new Error('sandbox job failed: ' + text);
        }
        // Yield a macrotask so pending fetches can settle before the next tick.
        outcome = await Promise.race([
          native,
          new Promise<Outcome>((resolve) => setTimeout(() => resolve({ kind: 'tick' }), 0)),
        ]);
      }
      promiseHandle.dispose();
      if (outcome.kind === 'failed') throw new Error('sandbox failed: ' + message(outcome.error));
      if (outcome.kind !== 'settled') throw new Error('sandbox failed');
      const settled = outcome.value;
      if ('error' in settled && settled.error) {
        const errorHandle = settled.error;
        const text = message(context.dump(errorHandle));
        errorHandle.dispose();
        throw new Error('sandbox error: ' + text);
      }
      const valueHandle = settled.value;
      const value = context.dump(valueHandle);
      valueHandle.dispose();
      return value;
    } finally {
      disposed = true;
      context.dispose();
      runtime.dispose();
    }
  };
}
