import { beforeAll, describe, expect, test } from 'bun:test';
import variant from '@jitl/quickjs-ng-wasmfile-release-sync';
import { newQuickJSWASMModuleFromVariant } from 'quickjs-emscripten-core';
import { createSandbox } from './sandbox';

let run: ReturnType<typeof createSandbox>;
let fast: ReturnType<typeof createSandbox>;

beforeAll(async () => {
  const QuickJS = await newQuickJSWASMModuleFromVariant(variant);
  run = createSandbox(QuickJS, { sliceBudgetMs: 50, totalBudgetMs: 200, wallDeadlineMs: 400 });
  fast = createSandbox(QuickJS, { sliceBudgetMs: 10, totalBudgetMs: 30, maxToolCalls: 2 });
});

const noTools = async () => undefined;

// A stuck sandbox must fail the test instead of hanging the suite.
async function settles<T>(promise: Promise<T>, ms = 5000): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('sandbox did not settle')), ms);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

describe('sandbox', () => {
  test('evaluates code and returns the value', async () => {
    expect(await run('return 1 + 2', noTools)).toBe(3);
  });

  test('exposes tools and awaits their results', async () => {
    const dispatch = async (name: string, args: unknown[]) => ({ echo: name, args });
    const result = await run('const r = await tools.echo({ a: 1 }); return r;', dispatch);
    expect(result).toEqual({ echo: 'echo', args: [{ a: 1 }] });
  });

  test('propagates tool errors into the guest', async () => {
    const dispatch = async () => {
      throw new Error('boom');
    };
    await expect(run('await tools.fail({}); return 1;', dispatch)).rejects.toThrow('boom');
  });

  test('has no network access in the guest', async () => {
    expect(await run('return typeof fetch', noTools)).toBe('undefined');
  });

  test('interrupts an endless loop with a timeout error', async () => {
    const started = Date.now();
    await expect(settles(run('while (true) {}', noTools))).rejects.toThrow(
      /sandbox timed out after 200 ms/,
    );
    expect(Date.now() - started).toBeLessThan(2000);
  });

  test('interrupts a loop that keeps a tool pending', async () => {
    const never = () => new Promise<never>(() => {});
    await expect(settles(run('tools.never({}); while (true) {}', never))).rejects.toThrow(
      /sandbox timed out/,
    );
  });

  test('times out when a tool never settles', async () => {
    const never = () => new Promise<never>(() => {});
    await expect(settles(run('return await tools.never({});', never))).rejects.toThrow(
      /sandbox timed out/,
    );
  });

  test('times out after an awaited tool call in a loop', async () => {
    await expect(
      settles(run('await tools.ok({}); while (true) {}', async () => 1)),
    ).rejects.toThrow(/sandbox timed out/);
  });

  test('a late tool rejection after the timeout does not crash the next run', async () => {
    const late = async () => {
      await new Promise((resolve) => setTimeout(resolve, 400));
      throw new Error('late boom');
    };
    await expect(settles(run('return await tools.slow({});', late))).rejects.toThrow(
      /sandbox timed out/,
    );
    await new Promise((resolve) => setTimeout(resolve, 500));
    expect(await run('return 7', noTools)).toBe(7);
  });

  test('enforces the tool call limit', async () => {
    const dispatch = async () => 1;
    await expect(settles(fast('while (true) { await tools.ok({}); }', dispatch))).rejects.toThrow(
      'tool call limit exceeded',
    );
  });
});
