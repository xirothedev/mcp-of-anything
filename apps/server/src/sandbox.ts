import type { QuickJSWASMModule, QuickJSHandle } from 'quickjs-emscripten-core';

export type ToolDispatcher = (name: string, args: unknown[]) => Promise<unknown>;

export interface SandboxOptions {
  memoryLimitBytes?: number;
  maxStackSizeBytes?: number;
  /** Busy time allowed in one uninterrupted execution slice. */
  sliceBudgetMs?: number;
  /** Total busy time allowed across the whole run; awaiting does not count. */
  totalBudgetMs?: number;
  /** Backstop for runs that wait on something that never settles. */
  wallDeadlineMs?: number;
  /**
   * Interrupt-handler invocations allowed across the run. QuickJS calls the
   * handler every few thousand bytecodes, so this bounds executed work even
   * when the clock is frozen during synchronous execution (as on Workers).
   */
  maxInterruptChecks?: number;
  maxToolCalls?: number;
}

function message(value: unknown): string {
  if (value instanceof Error) return value.message;
  if (typeof value === 'object' && value !== null && 'message' in value) {
    return typeof value.message === 'string' ? value.message : JSON.stringify(value.message);
  }
  return String(value);
}

function disposeOutcome(outcome: Outcome | undefined): void {
  if (!outcome) return;
  if (outcome.kind === 'settled') {
    outcome.result.value?.dispose();
    outcome.result.error?.dispose();
    return;
  }
  const error = outcome.error;
  if (typeof error === 'object' && error !== null && 'dispose' in error) {
    (error as QuickJSHandle).dispose();
  }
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

type PromiseResult = { value?: QuickJSHandle; error?: QuickJSHandle };
type Outcome = { kind: 'settled'; result: PromiseResult } | { kind: 'failed'; error: unknown };

export function createSandbox(QuickJS: QuickJSWASMModule, options: SandboxOptions = {}) {
  const memoryLimitBytes = options.memoryLimitBytes ?? 32 * 1024 * 1024;
  const maxStackSizeBytes = options.maxStackSizeBytes ?? 512 * 1024;
  const sliceBudgetMs = options.sliceBudgetMs ?? 4;
  const totalBudgetMs = options.totalBudgetMs ?? 8;
  const wallDeadlineMs = options.wallDeadlineMs ?? 30_000;
  const maxInterruptChecks = options.maxInterruptChecks ?? 1500;
  const maxToolCalls = options.maxToolCalls ?? 50;

  return async function runUntrusted(code: string, dispatch: ToolDispatcher): Promise<unknown> {
    const runtime = QuickJS.newRuntime();
    runtime.setMemoryLimit(memoryLimitBytes);
    runtime.setMaxStackSize(maxStackSizeBytes);
    const timeoutError = () => new Error('sandbox timed out after ' + totalBudgetMs + ' ms of CPU');
    const wallDeadline = Date.now() + wallDeadlineMs;
    const wallTimeoutError = () =>
      new Error('sandbox timed out after ' + wallDeadlineMs + ' ms of wall time');
    // Busy-time budget: only time spent executing guest code counts, so long
    // awaits (fetch, Workers AI) never trip it while a tight loop does.
    let sliceStart = 0;
    let busyMs = 0;
    let checks = 0;
    let interrupted = false;
    const beginSlice = () => {
      sliceStart = Date.now();
    };
    const endSlice = (count = true) => {
      if (sliceStart && count) busyMs += Date.now() - sliceStart;
      sliceStart = 0;
    };
    const overBudget = () => busyMs > totalBudgetMs;
    runtime.setInterruptHandler(() => {
      checks += 1;
      const over =
        checks > maxInterruptChecks ||
        (sliceStart !== 0 && (Date.now() - sliceStart > sliceBudgetMs || overBudget()));
      if (over) interrupted = true;
      return over;
    });
    const context = runtime.newContext();
    const deferreds = new Set<ReturnType<typeof context.newPromise>>();
    let promiseHandle: QuickJSHandle | undefined;
    let outcome: Outcome | undefined;
    let native: Promise<Outcome> | undefined;
    let consumed = false;
    try {
      const jobs: Array<() => void> = [];
      let calls = 0;
      const call = context.newFunction('__call', (nameHandle, argsHandle) => {
        const deferred = context.newPromise();
        deferreds.add(deferred);
        const name = context.getString(nameHandle);
        const args: unknown = JSON.parse(context.getString(argsHandle));
        const settle = (payload: unknown) => {
          jobs.push(() => {
            deferreds.delete(deferred);
            if (!deferred.alive) return;
            let handle: QuickJSHandle | undefined;
            try {
              handle = context.newString(JSON.stringify(payload));
              deferred.resolve(handle);
            } finally {
              handle?.dispose();
              deferred.dispose();
            }
          });
        };
        calls += 1;
        if (calls > maxToolCalls) {
          settle({ error: 'tool call limit exceeded' });
          return deferred.handle;
        }
        Promise.resolve()
          .then(() => dispatch(name, Array.isArray(args) ? args : [args]))
          .then(
            (value) => settle({ ok: value }),
            (error: unknown) => settle({ error: message(error) }),
          );
        return deferred.handle;
      });
      context.setProp(context.global, '__call', call);
      call.dispose();

      beginSlice();
      try {
        context.unwrapResult(context.evalCode(BOOTSTRAP)).dispose();
      } finally {
        endSlice();
      }

      const wrapped = '(async function () {\n' + code + '\n})()';
      beginSlice();
      let evaluated;
      try {
        evaluated = context.evalCode(wrapped);
      } finally {
        endSlice();
      }
      if (interrupted) {
        evaluated.dispose();
        throw timeoutError();
      }
      promiseHandle = context.unwrapResult(evaluated);

      native = context.resolvePromise(promiseHandle).then(
        (result): Outcome => ({ kind: 'settled', result }),
        (error: unknown): Outcome => ({ kind: 'failed', error }),
      );

      const pendingJobs = () => {
        while (jobs.length > 0) jobs.shift()?.();
        beginSlice();
        let pending;
        try {
          pending = runtime.executePendingJobs();
        } finally {
          // Idle ticks (no guest job ran) are waiting, not CPU time.
          endSlice(!pending || !('value' in pending) || pending.value > 0);
        }
        if (pending && 'error' in pending && pending.error) {
          const errorHandle = pending.error;
          const text = message(context.dump(errorHandle));
          errorHandle.dispose();
          if (interrupted) throw timeoutError();
          throw new Error('sandbox job failed: ' + text);
        }
        if (interrupted || overBudget()) throw timeoutError();
        if (Date.now() >= wallDeadline) throw wallTimeoutError();
      };
      // Drain guest jobs, then yield a macrotask so pending host calls can settle, until
      // the guest promise resolves or the deadline interrupts it.
      // Recursive rather than a loop: each call suspends at its await, so the stack
      // stays flat while ticks stay sequential (jobs drain before the next yield).
      const drive = async (): Promise<Outcome> => {
        pendingJobs();
        const next = await Promise.race([
          native,
          new Promise<undefined>((resolve) => setTimeout(() => resolve(undefined), 0)),
        ]);
        return next ?? drive();
      };
      outcome = await drive();
      promiseHandle.dispose();
      promiseHandle = undefined;
      consumed = true;
      if (outcome.kind === 'failed') throw new Error('sandbox failed: ' + message(outcome.error));
      if (outcome.result.error) {
        const errorHandle = outcome.result.error;
        const text = message(context.dump(errorHandle));
        errorHandle.dispose();
        throw new Error('sandbox error: ' + text);
      }
      if (!outcome.result.value) throw new Error('sandbox failed');
      const valueHandle = outcome.result.value;
      const value = context.dump(valueHandle);
      valueHandle.dispose();
      return value;
    } finally {
      // Let a settled native outcome surface so its handles are disposed before the runtime goes away.
      if (native && !consumed) {
        await new Promise((resolve) => setTimeout(resolve, 0));
        outcome ??= await Promise.race([native, Promise.resolve(undefined)]);
        disposeOutcome(outcome);
      }
      for (const deferred of deferreds) deferred.dispose();
      deferreds.clear();
      promiseHandle?.dispose();
      context.dispose();
      runtime.dispose();
    }
  };
}
